import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database, TablesInsert } from "@/integrations/supabase/types";
import {
  type AiEditInput,
  type AiResult,
  type FaqItem,
  type GenerateArticleInput,
  type GeneratedArticle,
  faqItemSchema,
  generatedArticleSchema,
} from "./ai-studio.types";

export interface CatalogContext {
  categories: { slug: string; name: string }[];
  products: { slug: string; title: string; isDemo: boolean }[];
}

type JsonSchema = Record<string, unknown>;

export interface AiProviderAdapter {
  id: "gemini";
  envKey: string;
  isConfigured: () => boolean;
  callJson: (model: string, prompt: string, schema: JsonSchema, fetcher: typeof fetch) => Promise<AiResult<unknown>>;
}

const CALL_TIMEOUT_MS = 90_000;
/** Attentes avant de relancer un modèle momentanément saturé (503). Un quota épuisé (429) n'est jamais relancé. */
const BUSY_RETRY_MS = [2_000, 6_000];

export const text = { type: "STRING" };
export const object = (properties: Record<string, JsonSchema>): JsonSchema => ({
  type: "OBJECT",
  properties,
  required: Object.keys(properties),
});
const faqJson = { type: "ARRAY", minItems: 5, maxItems: 5, items: object({ question: text, answer: text }) };
const ARTICLE_JSON = object({
  title: text,
  slug: text,
  excerpt: text,
  primaryKeyword: text,
  secondaryKeywords: { type: "ARRAY", maxItems: 5, items: text },
  metaTitle: text,
  metaDescription: text,
  body: text,
  faq: faqJson,
  internalLinks: { type: "ARRAY", maxItems: 8, items: object({ label: text, path: text }) },
  coverImageAlt: text,
});

function extractJsonBlock(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced?.[1] ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

const providerErrorSchema = z.object({
  error: z.object({ details: z.array(z.object({ reason: z.string().optional() })).default([]) }),
});

/** Google renvoie aussi un 400 pour une clé refusée : seul ce code de raison est lu, jamais journalisé ni affiché. */
async function isInvalidKeyResponse(response: Response): Promise<boolean> {
  const parsed = providerErrorSchema.safeParse(await response.json().catch(() => null));
  return parsed.success && parsed.data.error.details.some((d) => d.reason === "API_KEY_INVALID");
}

function mapProviderHttpError(
  status: number,
  invalidKey: boolean,
): { status: AiResult<never>["status"]; message: string } {
  if (invalidKey) {
    return {
      status: "invalid_key",
      message:
        "Clé Gemini invalide : Google refuse la clé enregistrée. Remplacez GEMINI_API_KEY dans les secrets du projet par une clé copiée depuis Google AI Studio.",
    };
  }
  if (status === 429) {
    return {
      status: "quota_exceeded",
      message:
        "Le quota gratuit du fournisseur IA est temporairement atteint (erreur 429). Aucune facturation n’a été déclenchée : réessayez plus tard ou choisissez un modèle plus léger.",
    };
  }
  if (status === 403) {
    return {
      status: "error",
      message:
        "Accès refusé par Google Gemini (erreur 403). Vérifiez la validité de la clé GEMINI_API_KEY, les restrictions du projet Google AI Studio et la disponibilité du niveau gratuit dans votre région.",
    };
  }
  if (status === 400 || status === 404) {
    return {
      status: "error",
      message:
        "Le modèle sélectionné n’est pas disponible pour cette clé ou la requête est invalide. Essayez un autre modèle Gemini dans les paramètres.",
    };
  }
  if (status === 503) {
    return {
      status: "error",
      message: "Ce modèle Gemini est saturé chez Google (erreur 503). Réessayez dans quelques minutes ou choisissez l’autre modèle.",
    };
  }
  return {
    status: "error",
    message: `Le fournisseur IA est momentanément indisponible (HTTP ${status}). Réessayez dans quelques instants.`,
  };
}

export const geminiAdapter: AiProviderAdapter = {
  id: "gemini",
  envKey: "GEMINI_API_KEY",
  isConfigured: () => Boolean(process.env["GEMINI_API_KEY"]?.trim()),
  callJson: async (model, prompt, schema, fetcher) => {
    const apiKey = process.env["GEMINI_API_KEY"]?.trim();
    if (!apiKey) {
      return {
        ok: false,
        data: null,
        status: "missing_key",
        httpStatus: null,
        error:
          "La clé serveur GEMINI_API_KEY n’est pas configurée. Ajoutez-la dans les secrets du projet pour activer la génération IA ; le reste du CMS continue de fonctionner.",
      };
    }
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const send = () => fetcher(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: schema,
            thinkingConfig: { thinkingLevel: "low" },
          },
        }),
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      });
      let response = await send();
      for (const delay of BUSY_RETRY_MS) {
        if (response.status !== 503) break;
        await response.body?.cancel();
        await new Promise((resolve) => setTimeout(resolve, delay));
        response = await send();
      }
      if (!response.ok) {
        console.error(`[StudioIA:gemini] HTTP ${response.status} model=${model}`);
        const mapped = mapProviderHttpError(response.status, await isInvalidKeyResponse(response));
        return { ok: false, data: null, status: mapped.status, httpStatus: response.status, error: mapped.message };
      }
      const payload = (await response.json()) as {
        candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
      };
      const candidate = payload.candidates?.[0];
      const answer = (candidate?.content?.parts ?? [])
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join("");
      if (candidate?.finishReason === "MAX_TOKENS") {
        return {
          ok: false,
          data: null,
          status: "error",
          httpStatus: response.status,
          error: "La réponse de l’IA a été coupée avant la fin. Réessayez ou choisissez une longueur plus courte.",
        };
      }
      if (!answer) {
        return {
          ok: false,
          data: null,
          status: "error",
          httpStatus: response.status,
          error: "Le fournisseur IA a renvoyé une réponse vide. Réessayez.",
        };
      }
      const parsed = extractJsonBlock(answer);
      return { ok: true, data: parsed, status: "completed", httpStatus: response.status, error: null };
    } catch (error) {
      const kind = error && typeof error === "object" && "name" in error ? String(error.name) : "UnknownError";
      console.error(`[StudioIA:gemini] failure=${kind}`);
      return {
        ok: false,
        data: null,
        status: "error",
        httpStatus: null,
        error:
          kind === "TimeoutError"
            ? "Le fournisseur IA a mis trop de temps à répondre. Réessayez ou choisissez une longueur plus courte."
            : "La réponse du fournisseur IA n’a pas pu être lue. Réessayez.",
      };
    }
  },
};

const ADAPTERS: Record<"gemini", AiProviderAdapter> = {
  gemini: geminiAdapter,
};

export function getProviderAdapter(id: "gemini"): AiProviderAdapter {
  return ADAPTERS[id];
}

function buildGeneratePrompt(input: GenerateArticleInput, catalog: CatalogContext): string {
  const lengthHint =
    input.length === "short"
      ? "au moins 700 mots, 4 sections H2"
      : input.length === "long"
        ? "au moins 1 800 mots, 8 sections H2 de plus de 200 mots chacune"
        : "au moins 1 200 mots, 6 sections H2 de plus de 180 mots chacune";
  const cats = catalog.categories.map((c) => `- ${c.name} (/categories/${c.slug})`).join("\n");
  const featured = catalog.products.find((p) => p.slug === input.featuredProductSlug);
  const prods = [...(featured ? [featured] : []), ...catalog.products.filter((p) => p !== featured)]
    .slice(0, 12)
    .map((p) => `- ${p.title} (/produit/${p.slug})${p.isDemo ? " [fiche de démonstration]" : ""}`)
    .join("\n");

  return `Tu es un rédacteur web SEO francophone senior pour DigitalMarket, une boutique de produits numériques destinée d'abord à la Belgique, puis à la France, au Luxembourg et à la Suisse.
Slogan : « Les meilleurs outils numériques, au même endroit. »

RÈGLES ABSOLUES :
- Rédige en français naturel, utile, original et lisible, sans bourrage de mots-clés.
- N'invente JAMAIS de statistiques, pourcentages, citations, études, avis clients, chiffres de vente ni promesses juridiques ou fiscales.
- Ne promets jamais un téléchargement immédiat ou un paiement actif pour un produit marqué [fiche de démonstration].
- Retourne UNIQUEMENT un objet JSON valide respectant exactement la structure demandée.

PARAMÈTRES :
- Sujet : ${input.topic}
- Mot-clé principal : ${input.primaryKeyword}
- Mots-clés secondaires : ${input.secondaryKeywords.join(", ") || "à proposer (5 maximum)"}
- Catégorie : ${input.categoryName || "Général"}
- Public cible : ${input.audience}
- Longueur souhaitée : ${lengthHint}
- Ton : ${input.tone}
- Objectif : ${input.objective}
- Produit à mettre en avant : ${featured ? `${featured.title} (/produit/${featured.slug})${featured.isDemo ? " [fiche de démonstration : présente-la comme un exemple, pas encore en vente]" : ""}` : "aucun en particulier"}

PAGES INTERNES RÉELLES DU SITE (utilise uniquement ces chemins pour internalLinks) :
- Accueil (/), Catalogue (/catalogue), Catégories (/categories), Guides (/guides), Contact (/contact)
${cats}
${prods}

STRUCTURE DU CHAMP "body" :
Utilise des titres Markdown propres uniquement pour la hiérarchie :
- Commence par une introduction structurée (sans répéter le H1 qui est déjà le champ "title").
- N'utilise ni lien, ni tableau, ni image dans "body" : les liens vont uniquement dans internalLinks. Listes avec "- ".
- Sépare chaque titre, paragraphe et liste par une ligne vide.
- Organise l'article avec des sections "## " (H2) et sous-sections "### " (H3).
- Inclus obligatoirement :
  1) des conseils pratiques concrets,
  2) des exemples concrets réalistes (sans inventer de faits vérifiés),
  3) une section dont le titre H2 contient « Erreurs à éviter »,
  4) une section dont le titre H2 commence par « Conclusion », claire et avec un appel à l'action adapté à DigitalMarket.

FORMAT JSON EXACT ATTENDU :
{
  "title": "Titre accrocheur H1 (max 110 caractères)",
  "slug": "slug-seo-en-minuscules-avec-tirets",
  "excerpt": "Introduction courte de 140 à 240 caractères",
  "primaryKeyword": "mot-clé principal",
  "secondaryKeywords": ["mot 1", "mot 2", "mot 3", "mot 4", "mot 5"],
  "metaTitle": "Meta title SEO unique (max 65 caractères)",
  "metaDescription": "Meta description SEO unique (130 à 160 caractères)",
  "body": "Contenu complet structuré avec ## et ###, conseils, exemples, erreurs à éviter, conclusion et appel à l'action DigitalMarket",
  "faq": [
    { "question": "Question 1 ?", "answer": "Réponse claire et utile." },
    { "question": "Question 2 ?", "answer": "Réponse claire et utile." },
    { "question": "Question 3 ?", "answer": "Réponse claire et utile." },
    { "question": "Question 4 ?", "answer": "Réponse claire et utile." },
    { "question": "Question 5 ?", "answer": "Réponse claire et utile." }
  ],
  "internalLinks": [
    { "label": "Texte d'ancre naturel", "path": "/catalogue" }
  ],
  "coverImageAlt": "Texte alternatif SEO descriptif pour l'image de couverture (max 150 caractères)"
}`;
}

function buildEditPrompt(input: AiEditInput): string {
  const words = countWords(input.text);
  const instructions: Record<AiEditInput["action"], string> = {
    proofread:
      "Corrige uniquement l'orthographe, la grammaire, la ponctuation et la typographie française en conservant le sens, le ton et la structure ## / ###. Retourne {\"text\": \"...\"}.",
    rephrase:
      "Réécris chaque phrase avec d'autres tournures pour rendre le texte plus fluide, clair et naturel en français, sans inventer de faits ni modifier la structure ## / ###. Ne recopie pas les phrases d'origine. Retourne {\"text\": \"...\"}.",
    shorten:
      `Raccourcis ce texte de ${words} mots à environ ${Math.round(words * 0.7)} mots, pas moins, en gardant les idées essentielles et la structure ## / ###. Retourne {"text": "..."}.`,
    expand:
      `Développe ce texte de ${words} mots jusqu'à au moins ${Math.round(words * 1.5)} mots : ajoute dans chaque section un nouveau paragraphe d'explications pratiques et un exemple concret, sans inventer de statistiques, citations ou sources. Garde la structure ## / ###. Ne renvoie pas le texte inchangé. Retourne {"text": "..."}.`,
    regenerate_faq:
      "Génère exactement 5 questions-réponses pertinentes et utiles (sans inventer de faits) à partir de cet article DigitalMarket. Retourne {\"faq\": [{\"question\": \"...\", \"answer\": \"...\"}]}.",
    improve_seo:
      "Améliore le SEO naturel (hiérarchie ## / ###, lisibilité, intégration naturelle du mot-clé sans bourrage, méta title max 65 car., méta description 130-160 car.). Retourne {\"text\": \"...\", \"metaTitle\": \"...\", \"metaDescription\": \"...\", \"excerpt\": \"...\"}.",
  };
  return `Tu assistes l'éditeur du CMS DigitalMarket (français).
N'invente jamais de statistiques, citations, sources, avis clients ou promesses juridiques.
Titre de l'article : ${input.title || "Sans titre"}
Mot-clé principal : ${input.primaryKeyword || "non précisé"}
Mots-clés secondaires : ${input.secondaryKeywords.join(", ") || "aucun"}

TEXTE :
${input.text}

TÂCHE À APPLIQUER AU TEXTE CI-DESSUS :
${instructions[input.action]}`;
}

export type AdminCheck = () => Promise<{ data: boolean | null; error: unknown }>;

export async function generateArticleWithProvider(
  checkAdmin: AdminCheck,
  input: GenerateArticleInput,
  catalog: CatalogContext,
  fetcher: typeof fetch = fetch,
): Promise<AiResult<GeneratedArticle>> {
  const role = await checkAdmin();
  if (role.error || role.data !== true) throw new Error("Accès réservé aux administrateurs.");
  const adapter = getProviderAdapter(input.provider);
  const prompt = buildGeneratePrompt(input, catalog);
  let missing: string[] = [];
  let httpStatus: number | null = null;
  let short: GeneratedArticle | null = null;
  const allowed = allowedPaths(catalog);
  const deliver = (article: GeneratedArticle, notice?: string): AiResult<GeneratedArticle> => ({
    ok: true,
    data: { ...article, internalLinks: article.internalLinks.filter((l) => allowed.has(l.path)).slice(0, 8) },
    status: "completed",
    httpStatus,
    error: null,
    ...(notice ? { notice } : {}),
  });
  // Une seule reprise, sur le même modèle gratuit, quand l'article rendu est incomplet.
  for (let attempt = 0; attempt < 2; attempt++) {
    const ask = short
      ? `${prompt}\n\nATTENTION : ton brouillon ci-dessous est trop court (${countWords(short.body)} mots). Reprends-le en entier et développe chaque section H2 avec deux ou trois paragraphes et un exemple de plus, pour atteindre la longueur souhaitée. Garde l'introduction, les H3, « Erreurs à éviter » et « Conclusion ».\n\nBROUILLON À DÉVELOPPER :\n${short.body}`
      : missing.length
      ? `${prompt}\n\nATTENTION : ta réponse précédente était incomplète. Éléments à corriger : ${missing.join(" ; ")}.`
      : prompt;
    const raw = await adapter.callJson(input.model, ask, ARTICLE_JSON, fetcher);
    if (!raw.ok) {
      if (short) break;
      return { ...raw, data: null };
    }
    httpStatus = raw.httpStatus;
    const parsed = generatedArticleSchema.safeParse(tidyArticle(raw.data));
    missing = parsed.success
      ? missingParts(parsed.data, input.length)
      : [...new Set(parsed.error.issues.map((i) => `champ ${String(i.path[0] ?? "article")}`))];
    if (parsed.success && missing.length === 0) return deliver(parsed.data);
    if (parsed.success && missing.length === 1 && missing[0] === TOO_SHORT && (!short || countWords(parsed.data.body) > countWords(short.body))) {
      short = parsed.data;
    }
    console.error(`[StudioIA] incomplete article attempt=${attempt + 1} parts=${missing.length}`);
  }
  // Seule la longueur manque : l'article est livré avec un avertissement plutôt que perdu.
  if (short) {
    return deliver(short, `Article complet, mais plus court que demandé (${countWords(short.body)} mots). Utilisez « Développer » pour l’allonger.`);
  }
  return {
    ok: false,
    data: null,
    status: "error",
    httpStatus,
    error: `L’article généré était incomplet (${missing.join(", ")}). Rien n’a été enregistré : réessayez la génération.`,
  };
}

const TOO_SHORT = "texte trop court";
const countWords = (body: string) => body.split(/\s+/).filter(Boolean).length;
const MIN_WORDS: Record<GenerateArticleInput["length"], number> = { short: 450, medium: 750, long: 1100 };

/** Ce qui manque à un article pour être considéré comme complet. */
export function missingParts(article: GeneratedArticle, length: GenerateArticleInput["length"]): string[] {
  const h2 = article.body.match(/^## .+$/gm) ?? [];
  const missing: string[] = [];
  if (countWords(article.body) < MIN_WORDS[length]) missing.push(TOO_SHORT);
  if (h2.length < 4) missing.push("sections H2");
  if (!/^### .+$/m.test(article.body)) missing.push("sous-sections H3");
  if (!/^#{2,3} .*erreurs?/im.test(article.body)) missing.push("section « Erreurs à éviter »");
  if (!h2.some((t) => /conclusion/i.test(t))) missing.push("conclusion");
  if (/^\s*#/.test(article.body)) missing.push("introduction avant le premier titre");
  return missing;
}

function allowedPaths(catalog: CatalogContext): Set<string> {
  return new Set([
    "/", "/catalogue", "/categories", "/guides", "/contact",
    ...catalog.categories.map((c) => `/categories/${c.slug}`),
    ...catalog.products.map((p) => `/produit/${p.slug}`),
  ]);
}

export function clip(value: unknown, max: number): unknown {
  if (typeof value !== "string" || value.trim().length <= max) return value;
  const cut = value.trim().slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).replace(/[\s,;:.–-]+$/, "")}…`;
}

/** Un meta title trop long de quelques lettres ne doit pas faire perdre tout l'article. */
function tidyArticle(raw: unknown): unknown {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
  const a = raw as Record<string, unknown>;
  return {
    ...a,
    title: clip(a["title"], 140),
    metaTitle: clip(a["metaTitle"], 75),
    metaDescription: clip(a["metaDescription"], 170),
    excerpt: clip(a["excerpt"], 300),
    coverImageAlt: clip(a["coverImageAlt"], 200),
    secondaryKeywords: Array.isArray(a["secondaryKeywords"]) ? a["secondaryKeywords"].slice(0, 5) : a["secondaryKeywords"],
  };
}

const textOnly = object({ text });
const EDIT_JSON: Record<AiEditInput["action"], JsonSchema> = {
  proofread: textOnly,
  rephrase: textOnly,
  shorten: textOnly,
  expand: textOnly,
  regenerate_faq: object({ faq: faqJson }),
  improve_seo: object({ text, metaTitle: text, metaDescription: text, excerpt: text }),
};

const editedText = z.object({ text: z.string().trim().min(5).max(30000) });
const editedFaq = z.object({ faq: z.array(faqItemSchema).length(5) });
const editedSeo = editedText.extend({
  metaTitle: z.string().trim().min(3).max(75),
  metaDescription: z.string().trim().min(20).max(170),
  excerpt: z.string().trim().min(10).max(300),
});
export type AiEditOutput = Partial<z.infer<typeof editedSeo> & z.infer<typeof editedFaq>>;

function parseEdit(action: AiEditInput["action"], raw: unknown): AiEditOutput | null {
  const schema = action === "regenerate_faq" ? editedFaq : action === "improve_seo" ? editedSeo : editedText;
  const parsed = schema.safeParse(action === "improve_seo" ? tidyArticle(raw) : raw);
  return parsed.success ? parsed.data : null;
}

export async function runEditActionWithProvider(
  checkAdmin: AdminCheck,
  input: AiEditInput,
  fetcher: typeof fetch = fetch,
): Promise<AiResult<AiEditOutput>> {
  const role = await checkAdmin();
  if (role.error || role.data !== true) throw new Error("Accès réservé aux administrateurs.");
  const adapter = getProviderAdapter(input.provider);
  let httpStatus: number | null = null;
  let error = "";
  // Une seule reprise, sur le même modèle gratuit, quand l'IA rend le texte tel quel.
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = await adapter.callJson(input.model, buildEditPrompt(input), EDIT_JSON[input.action], fetcher);
    if (!raw.ok) return { ...raw, data: null };
    httpStatus = raw.httpStatus;
    const edited = parseEdit(input.action, raw.data);
    if (edited && !isUnchanged(input, edited)) return { ok: true, data: edited, status: "completed", httpStatus, error: null };
    error = edited
      ? "L’IA a renvoyé un texte presque identique. Votre contenu n’a pas été modifié : réessayez."
      : "La réponse d’édition IA était incomplète. Votre contenu n’a pas été modifié.";
  }
  return { ok: false, data: null, status: "error", httpStatus, error };
}

/** Une action annoncée comme appliquée doit avoir réellement changé le texte. */
function isUnchanged(input: AiEditInput, edited: AiEditOutput): boolean {
  if (edited.text === undefined) return false;
  if (input.action === "expand") return countWords(edited.text) < countWords(input.text) * 1.1;
  if (input.action === "shorten") return countWords(edited.text) >= countWords(input.text);
  return input.action === "rephrase" && edited.text === input.text.trim();
}

export function getProviderStatuses(): Record<"gemini", boolean> {
  return { gemini: geminiAdapter.isConfigured() };
}

/** Au-delà, une ligne « en cours » vient d'un appel interrompu et ne doit plus bloquer le Studio. */
const STALE_RUN_MS = 4 * 60 * 1000;
type GenerationRow = Omit<TablesInsert<"ai_generations">, "status">;

/** Journalise l'opération et refuse une deuxième génération simultanée (index unique en base). */
export async function withGenerationLog<T>(
  db: SupabaseClient<Database>,
  row: GenerationRow,
  run: () => Promise<AiResult<T>>,
): Promise<AiResult<T>> {
  await db
    .from("ai_generations")
    .update({ status: "error", error_message: "Génération interrompue avant la fin.", completed_at: new Date().toISOString() })
    .eq("status", "running")
    .lt("created_at", new Date(Date.now() - STALE_RUN_MS).toISOString());
  const started = await db.from("ai_generations").insert({ ...row, status: "running" }).select("id").single();
  if (started.error) {
    if (started.error.code === "23505") {
      return {
        ok: false,
        data: null,
        status: "busy",
        httpStatus: null,
        error: "Une opération IA est déjà en cours. Patientez quelques secondes avant de relancer.",
      };
    }
    console.error("[StudioIA] log insert failed", started.error.code);
    throw new Error("Le journal du Studio IA est indisponible.");
  }
  const finish = async (status: string, httpStatus: number | null, message: string | null) => {
    const { error } = await db
      .from("ai_generations")
      .update({ status, http_status: httpStatus, error_message: message, completed_at: new Date().toISOString() })
      .eq("id", started.data.id);
    if (error) console.error("[StudioIA] log update failed", error.code);
  };
  try {
    const result = await run();
    await finish(result.ok ? "completed" : result.status === "quota_exceeded" ? "quota_exceeded" : "error", result.httpStatus, result.error);
    return result;
  } catch (error) {
    await finish("error", null, "Erreur interne pendant la génération.");
    throw error;
  }
}
