import { z } from "zod";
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

export interface AiProviderAdapter {
  id: "gemini";
  envKey: string;
  isConfigured: () => boolean;
  callJson: (model: string, prompt: string, fetcher: typeof fetch) => Promise<AiResult<unknown>>;
}

const ALLOWED_GEMINI_MODEL = /^[a-z0-9][a-z0-9.-]{1,60}$/i;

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
      status: "error",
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
  return {
    status: "error",
    message: `Le fournisseur IA est momentanément indisponible (HTTP ${status}). Réessayez dans quelques instants.`,
  };
}

export const geminiAdapter: AiProviderAdapter = {
  id: "gemini",
  envKey: "GEMINI_API_KEY",
  isConfigured: () => Boolean(process.env["GEMINI_API_KEY"]?.trim()),
  callJson: async (model, prompt, fetcher) => {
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
    if (!ALLOWED_GEMINI_MODEL.test(model)) {
      return { ok: false, data: null, status: "error", httpStatus: 400, error: "Nom de modèle invalide." };
    }
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
      const response = await fetcher(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) {
        console.error(`[StudioIA:gemini] HTTP ${response.status} model=${model}`);
        const mapped = mapProviderHttpError(response.status, await isInvalidKeyResponse(response));
        return { ok: false, data: null, status: mapped.status, httpStatus: response.status, error: mapped.message };
      }
      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) {
        return {
          ok: false,
          data: null,
          status: "error",
          httpStatus: response.status,
          error: "Le fournisseur IA a renvoyé une réponse vide. Réessayez.",
        };
      }
      const parsed = extractJsonBlock(text);
      return { ok: true, data: parsed, status: "completed", httpStatus: response.status, error: null };
    } catch (error) {
      const kind = error instanceof Error ? error.name : "UnknownError";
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
      ? "environ 700 mots"
      : input.length === "long"
        ? "environ 1 800 mots"
        : "environ 1 200 mots";
  const cats = catalog.categories.map((c) => `- ${c.name} (/categories/${c.slug})`).join("\n");
  const prods = catalog.products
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
- Produit à mettre en avant : ${input.featuredProductTitle ? `${input.featuredProductTitle} (/produit/${input.featuredProductSlug})` : "aucun en particulier"}

PAGES INTERNES RÉELLES DU SITE (utilise uniquement ces chemins pour internalLinks) :
- Accueil (/), Catalogue (/catalogue), Catégories (/categories), Guides (/guides), Contact (/contact)
${cats}
${prods}

STRUCTURE DU CHAMP "body" :
Utilise des titres Markdown propres uniquement pour la hiérarchie :
- Commence par une introduction structurée (sans répéter le H1 qui est déjà le champ "title").
- Organise l'article avec des sections "## " (H2) et sous-sections "### " (H3).
- Inclus obligatoirement :
  1) des conseils pratiques concrets,
  2) des exemples concrets réalistes (sans inventer de faits vérifiés),
  3) une section « Erreurs à éviter »,
  4) une conclusion claire avec un appel à l'action adapté à DigitalMarket.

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
  const instructions: Record<AiEditInput["action"], string> = {
    proofread:
      "Corrige uniquement l'orthographe, la grammaire, la ponctuation et la typographie française en conservant le sens, le ton et la structure ## / ###. Retourne {\"text\": \"...\"}.",
    rephrase:
      "Reformule ce texte pour le rendre plus fluide, clair et naturel en français, sans inventer de faits ni modifier la structure ## / ###. Retourne {\"text\": \"...\"}.",
    shorten:
      "Raccourcis ce texte d'environ 30 % en gardant les idées essentielles et la structure ## / ###. Retourne {\"text\": \"...\"}.",
    expand:
      "Développe ce texte avec des explications pratiques et exemples concrets sans inventer de statistiques, citations ou sources. Garde la structure ## / ###. Retourne {\"text\": \"...\"}.",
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

TÂCHE :
${instructions[input.action]}

TEXTE :
${input.text}`;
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
  const raw = await adapter.callJson(input.model, buildGeneratePrompt(input, catalog), fetcher);
  if (!raw.ok) return { ...raw, data: null };
  const parsed = generatedArticleSchema.safeParse(raw.data);
  if (!parsed.success) {
    console.error("[StudioIA] schema mismatch on generated article");
    return {
      ok: false,
      data: null,
      status: "error",
      httpStatus: raw.httpStatus,
      error: "L’article généré était incomplet. Réessayez la génération.",
    };
  }
  return {
    ok: true,
    data: {
      ...parsed.data,
      internalLinks: parsed.data.internalLinks.filter((l) => l.path.startsWith("/")),
    },
    status: "completed",
    httpStatus: raw.httpStatus,
    error: null,
  };
}

const editTextResponseSchema = z.object({
  text: z.string().trim().min(5).max(30000).optional(),
  metaTitle: z.string().trim().max(75).optional(),
  metaDescription: z.string().trim().max(170).optional(),
  excerpt: z.string().trim().max(300).optional(),
  faq: z.array(faqItemSchema).min(3).max(8).optional(),
});
export type AiEditOutput = z.infer<typeof editTextResponseSchema>;

export async function runEditActionWithProvider(
  checkAdmin: AdminCheck,
  input: AiEditInput,
  fetcher: typeof fetch = fetch,
): Promise<AiResult<AiEditOutput>> {
  const role = await checkAdmin();
  if (role.error || role.data !== true) throw new Error("Accès réservé aux administrateurs.");
  const adapter = getProviderAdapter(input.provider);
  const raw = await adapter.callJson(input.model, buildEditPrompt(input), fetcher);
  if (!raw.ok) return { ...raw, data: null };
  const parsed = editTextResponseSchema.safeParse(raw.data);
  if (!parsed.success) {
    return {
      ok: false,
      data: null,
      status: "error",
      httpStatus: raw.httpStatus,
      error: "La réponse d’édition IA était incomplète. Votre contenu n’a pas été modifié.",
    };
  }
  return { ok: true, data: parsed.data, status: "completed", httpStatus: raw.httpStatus, error: null };
}

export function getProviderStatuses(): Record<"gemini", boolean> {
  return { gemini: geminiAdapter.isConfigured() };
}