import { afterEach, describe, expect, it, vi } from "vitest";
import {
  generateArticleWithProvider,
  missingParts,
  runEditActionWithProvider,
} from "../lib/ai-studio.server";
import { aiEditInputSchema, generateArticleInputSchema, isInternalPath, type GenerateArticleInput } from "../lib/ai-studio.types";

const allowAdmin = async () => ({ data: true, error: null });
const denyAdmin = async () => ({ data: false, error: null });
const failAdmin = async () => ({ data: null, error: new Error("db error") });

const sampleInput: GenerateArticleInput = {
  provider: "gemini",
  model: "gemini-3.5-flash-lite",
  topic: "Choisir des templates professionnels pour indépendants",
  primaryKeyword: "templates professionnels",
  secondaryKeywords: ["indépendants", "Belgique", "productivité"],
  categoryName: "Templates",
  audience: "Indépendants en Belgique et France",
  length: "medium",
  tone: "pedagogique",
  objective: "conseiller",
  featuredProductTitle: "",
  featuredProductSlug: "",
};

const sampleCatalog = {
  categories: [{ slug: "templates", name: "Templates" }],
  products: [{ slug: "pack-devis", title: "Pack devis", isDemo: true }],
};

const validArticleJson = {
  title: "Templates professionnels : bien choisir ses modèles en indépendant",
  slug: "templates-professionnels-choisir-modeles-independant",
  excerpt: "Découvrez comment sélectionner des templates clairs et adaptables pour gagner du temps dans votre activité d'indépendant.",
  primaryKeyword: "templates professionnels",
  secondaryKeywords: ["indépendants", "Belgique", "productivité", "documents", "modèles"],
  metaTitle: "Templates professionnels : guide pratique pour indépendants",
  metaDescription: "Méthode claire pour choisir des templates professionnels adaptés aux indépendants en Belgique, France, Luxembourg et Suisse.",
  body: [
    "Une introduction qui pose le sujet.",
    "## Pourquoi standardiser ses documents",
    "mot ".repeat(400).trim(),
    "### Conseils pratiques",
    "- Vérifiez le format du fichier.\n- Testez la personnalisation.",
    "## Exemples concrets",
    "mot ".repeat(400).trim(),
    "## Erreurs à éviter",
    "Ne multipliez pas les outils incompatibles.",
    "## Conclusion",
    "Explorez le catalogue DigitalMarket.",
  ].join("\n\n"),
  faq: [
    { question: "Quel format de template choisir ?", answer: "Choisissez un format compatible avec vos outils actuels." },
    { question: "Peut-on adapter un template à sa marque ?", answer: "Oui, adaptez les couleurs, la typographie et vos mentions." },
    { question: "Les templates remplacent-ils un conseil juridique ?", answer: "Non, faites valider vos mentions légales par un professionnel." },
    { question: "Combien de modèles faut-il au départ ?", answer: "Commencez par deux ou trois documents utilisés chaque semaine." },
    { question: "Où ranger ses modèles ?", answer: "Dans un dossier dédié avec une version de référence." },
  ],
  internalLinks: [
    { label: "Voir les templates", path: "/categories/templates" },
    { label: "Lien externe interdit", path: "https://evil.example/x" },
    { label: "Lien externe déguisé", path: "//evil.example/x" },
    { label: "Page inventée", path: "/produit/inexistant" },
  ],
  coverImageAlt: "Bureau minimaliste avec ordinateur affichant des modèles de documents professionnels",
};

const origKey = process.env["GEMINI_API_KEY"];
afterEach(() => {
  if (origKey === undefined) delete process.env["GEMINI_API_KEY"];
  else process.env["GEMINI_API_KEY"] = origKey;
});

describe("Studio IA server rules", () => {
  it("refuse les non-administrateurs sans appel réseau", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    let called = false;
    await expect(
      generateArticleWithProvider(denyAdmin, sampleInput, sampleCatalog, async () => {
        called = true;
        return new Response();
      }),
    ).rejects.toThrow("Accès réservé aux administrateurs.");
    expect(called).toBe(false);
  });

  it("refuse si la vérification de rôle échoue", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    await expect(
      runEditActionWithProvider(failAdmin, {
        provider: "gemini",
        model: "gemini-3.5-flash-lite",
        action: "proofread",
        title: "Test",
        primaryKeyword: "test",
        secondaryKeywords: [],
        text: "Un texte de test suffisamment long.",
      }),
    ).rejects.toThrow("Accès réservé aux administrateurs.");
  });

  it("signale proprement une clé GEMINI_API_KEY absente", async () => {
    delete process.env["GEMINI_API_KEY"];
    const res = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog);
    expect(res.ok).toBe(false);
    expect(res.status).toBe("missing_key");
    expect(res.error).toContain("GEMINI_API_KEY");
  });

  it("gère l'erreur 429 (quota gratuit épuisé) sans bascule payante", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const res = await generateArticleWithProvider(
      allowAdmin,
      sampleInput,
      sampleCatalog,
      async () => new Response("rate limit", { status: 429 }),
    );
    expect(res.ok).toBe(false);
    expect(res.status).toBe("quota_exceeded");
    expect(res.httpStatus).toBe(429);
    expect(res.error).toContain("quota");
  });

  it("signale une clé invalide au lieu d'accuser le modèle (400 API_KEY_INVALID)", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const respond = (reason: string) => async () =>
      new Response(JSON.stringify({ error: { code: 400, details: [{ reason }, { locale: "en-US" }] } }), { status: 400 });
    const badKey = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, respond("API_KEY_INVALID"));
    expect(badKey.status).toBe("invalid_key");
    expect(badKey.error).toContain("Clé Gemini invalide");
    const badModel = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, respond("OTHER"));
    expect(badModel.error).toContain("modèle");
    expect(badModel.error).not.toContain("Clé Gemini invalide");
  });

  it("gère l'erreur 403 sans exposer la clé ni le corps brut", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaSecretValue12345";
    const res = await generateArticleWithProvider(
      allowAdmin,
      sampleInput,
      sampleCatalog,
      async () => new Response("raw upstream AIzaSecretValue12345", { status: 403 }),
    );
    expect(res.ok).toBe(false);
    expect(res.status).toBe("error");
    expect(res.httpStatus).toBe(403);
    expect(res.error).not.toContain("AIzaSecretValue12345");
  });

  it("valide une génération Gemini complète et filtre les liens externes", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    let sentHeader = "";
    const res = await generateArticleWithProvider(
      allowAdmin,
      sampleInput,
      sampleCatalog,
      async (_url, init) => {
        const headers = init?.headers as Record<string, string>;
        sentHeader = headers["x-goog-api-key"] ?? "";
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(validArticleJson) }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      },
    );
    expect(sentHeader).toBe("AIzaTestKey");
    expect(res.ok).toBe(true);
    expect(res.data?.faq).toHaveLength(5);
    expect(res.data?.internalLinks).toEqual([{ label: "Voir les templates", path: "/categories/templates" }]);
  });

  it("exécute une action d'édition IA (régénération FAQ)", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const res = await runEditActionWithProvider(
      allowAdmin,
      {
        provider: "gemini",
        model: "gemini-3.5-flash-lite",
        action: "regenerate_faq",
        title: "Templates",
        primaryKeyword: "templates",
        secondaryKeywords: [],
        text: validArticleJson.body,
      },
      async () =>
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify({ faq: validArticleJson.faq }) }] } }],
          }),
          { status: 200 },
        ),
    );
    expect(res.ok).toBe(true);
    expect(res.data?.faq).toHaveLength(5);
  });

  const reply = (article: unknown, finishReason = "STOP") =>
    new Response(JSON.stringify({ candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify(article) }] } }] }));

  it("redemande une seule fois un article incomplet, puis l'accepte", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const answers = [{ ...validArticleJson, faq: validArticleJson.faq.slice(0, 4) }, validArticleJson];
    let calls = 0;
    const res = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, async () => reply(answers[calls++]));
    expect(calls).toBe(2);
    expect(res.ok).toBe(true);
  });

  it("refuse un article toujours incomplet et dit ce qui manque", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    let calls = 0;
    const noConclusion = { ...validArticleJson, body: validArticleJson.body.replace("## Conclusion", "## Suite") };
    const res = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, async () => {
      calls++;
      return reply(noConclusion);
    });
    expect(calls).toBe(2);
    expect(res.data).toBeNull();
    expect(res.error).toContain("conclusion");
  });

  it("fait développer un article trop court, puis le livre avec un avertissement au lieu de le perdre", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const brief = { ...validArticleJson, body: validArticleJson.body.replaceAll("mot ".repeat(400).trim(), "mot ".repeat(200).trim()) };
    const prompts: string[] = [];
    const res = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, async (_url, init) => {
      prompts.push(String(init?.body));
      return reply(brief);
    });
    expect(prompts).toHaveLength(2);
    expect(prompts[1]).toContain("BROUILLON À DÉVELOPPER");
    expect(res.data?.body).toBe(brief.body);
    expect(res.notice).toContain("plus court que demandé");
  });

  it("garde le premier article si la reprise tombe sur un quota épuisé", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const brief = { ...validArticleJson, body: validArticleJson.body.replaceAll("mot ".repeat(400).trim(), "mot ".repeat(200).trim()) };
    let calls = 0;
    const res = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, async () =>
      calls++ === 0 ? reply(brief) : new Response("{}", { status: 429 }),
    );
    expect(res.data?.body).toBe(brief.body);
  });

  it("relance le même modèle quand Google est momentanément saturé (503)", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    vi.useFakeTimers();
    const urls: string[] = [];
    const pending = generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, async (url) => {
      urls.push(String(url));
      return urls.length === 1 ? new Response("{}", { status: 503 }) : reply(validArticleJson);
    });
    await vi.runAllTimersAsync();
    const res = await pending;
    vi.useRealTimers();
    expect(res.ok).toBe(true);
    expect(urls).toHaveLength(2);
    expect(new Set(urls).size).toBe(1);
  });

  it("n'annonce pas « Développer » comme réussi quand le texte revient inchangé", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const text = "Un texte de test suffisamment long.";
    const edit = aiEditInputSchema.parse({ action: "expand", title: "T", text });
    const same = await runEditActionWithProvider(allowAdmin, edit, async () => reply({ text }));
    expect(same.ok).toBe(false);
    const longer = `${text} Voici un exemple concret en plus.`;
    let calls = 0;
    const retried = await runEditActionWithProvider(allowAdmin, edit, async () => reply({ text: calls++ === 0 ? text : longer }));
    expect(retried.data?.text).toBe(longer);
  });

  it("raccourcit un meta title trop long au lieu de perdre l'article", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const res = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, async () =>
      reply({ ...validArticleJson, metaTitle: "Templates professionnels ".repeat(6) }),
    );
    expect(res.ok).toBe(true);
    expect(res.data?.metaTitle.length).toBeLessThanOrEqual(75);
  });

  it("refuse une réponse coupée et une action IA sans résultat utile", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const cut = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, async () => reply(validArticleJson, "MAX_TOKENS"));
    expect(cut.error).toContain("coupée");
    const edit = aiEditInputSchema.parse({ action: "regenerate_faq", title: "T", text: "Un texte de test suffisamment long." });
    const useless = await runEditActionWithProvider(allowAdmin, edit, async () => reply({ text: "Pas de FAQ" }));
    expect(useless.ok).toBe(false);
  });

  it("signale un délai dépassé", async () => {
    process.env["GEMINI_API_KEY"] = "AIzaTestKey";
    const res = await generateArticleWithProvider(allowAdmin, sampleInput, sampleCatalog, async () => {
      throw new DOMException("timeout", "TimeoutError");
    });
    expect(res.error).toContain("trop de temps");
  });

  it("n'accepte que les modèles du niveau gratuit et les chemins internes", () => {
    expect(generateArticleInputSchema.safeParse({ ...sampleInput, model: "gemini-4-carbon" }).success).toBe(false);
    expect(generateArticleInputSchema.safeParse(sampleInput).success).toBe(true);
    expect(isInternalPath("/catalogue")).toBe(true);
    expect(isInternalPath("//evil.example")).toBe(false);
    expect(missingParts(validArticleJson, "long")).toContain("texte trop court");
  });
});
