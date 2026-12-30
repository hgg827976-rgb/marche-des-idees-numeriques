import { afterEach, describe, expect, it } from "vitest";
import {
  generateArticleWithProvider,
  runEditActionWithProvider,
} from "../lib/ai-studio.server";
import type { GenerateArticleInput } from "../lib/ai-studio.types";

const allowAdmin = async () => ({ data: true, error: null });
const denyAdmin = async () => ({ data: false, error: null });
const failAdmin = async () => ({ data: null, error: new Error("db error") });

const sampleInput: GenerateArticleInput = {
  provider: "gemini",
  model: "gemini-2.5-flash",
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
  body: "## Pourquoi standardiser ses documents\n\nUn bon modèle évite de repartir de zéro à chaque devis ou compte rendu et améliore la cohérence.\n\n### Conseils pratiques\n\n- Vérifiez le format du fichier.\n- Testez la personnalisation.\n\n## Erreurs à éviter\n\nNe multipliez pas les outils incompatibles.\n\n## Conclusion\n\nExplorez le catalogue DigitalMarket pour trouver les ressources adaptées à votre activité.",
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
        model: "gemini-2.5-flash",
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
    expect(badKey.ok).toBe(false);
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
        model: "gemini-2.5-flash",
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
});