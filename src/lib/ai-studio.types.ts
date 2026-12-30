import { z } from "zod";

export const AI_LENGTHS = [
  { value: "short", label: "Courte (~700 mots)" },
  { value: "medium", label: "Moyenne (~1 200 mots)" },
  { value: "long", label: "Longue (~1 800 mots)" },
] as const;

export const AI_TONES = [
  { value: "professionnel", label: "Professionnel" },
  { value: "pedagogique", label: "Pédagogique" },
  { value: "commercial", label: "Commercial" },
  { value: "informatif", label: "Informatif" },
  { value: "journalistique", label: "Journalistique" },
] as const;

export const AI_OBJECTIVES = [
  { value: "informer", label: "Informer" },
  { value: "expliquer", label: "Expliquer" },
  { value: "comparer", label: "Comparer" },
  { value: "conseiller", label: "Conseiller" },
  { value: "vendre", label: "Vendre" },
] as const;

/** Uniquement des modèles inclus dans le niveau gratuit de Google : cette liste est aussi vérifiée côté serveur. */
export const GEMINI_MODELS = [
  { value: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (rapide, recommandé)" },
  { value: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen (plus lent, parfois saturé)" },
] as const;
export const DEFAULT_GEMINI_MODEL = GEMINI_MODELS[0].value;
export type GeminiModel = (typeof GEMINI_MODELS)[number]["value"];
export const geminiModelSchema = z
  .enum(GEMINI_MODELS.map((m) => m.value) as [GeminiModel, ...GeminiModel[]])
  .default(DEFAULT_GEMINI_MODEL);

export const AI_PROVIDERS = [
  {
    id: "gemini" as const,
    name: "Google Gemini API",
    envKey: "GEMINI_API_KEY",
    defaultModel: DEFAULT_GEMINI_MODEL,
    models: GEMINI_MODELS,
    docsUrl: "https://aistudio.google.com/apikey",
    freeTierNote:
      "Niveau gratuit soumis aux quotas et conditions de Google AI Studio (variables selon le compte, le pays et le modèle). Aucune facturation n’est activée automatiquement.",
  },
] as const;

export type AiProviderId = (typeof AI_PROVIDERS)[number]["id"];

export const faqItemSchema = z.object({
  question: z.string().trim().min(3).max(240),
  answer: z.string().trim().min(3).max(1200),
});
export type FaqItem = z.infer<typeof faqItemSchema>;

export const internalLinkSchema = z.object({
  label: z.string().trim().min(2).max(140),
  path: z.string().trim().min(1).max(240),
});
/** « //site.com » mène hors du site : seul un vrai chemin interne est accepté. */
export const isInternalPath = (path: string) => /^\/(?![/\\])/.test(path);
export type InternalLinkItem = z.infer<typeof internalLinkSchema>;

export const generateArticleInputSchema = z.object({
  provider: z.enum(["gemini"]).default("gemini"),
  model: geminiModelSchema,
  topic: z.string().trim().min(4, "Indiquez un sujet (4 caractères min.).").max(240),
  primaryKeyword: z.string().trim().min(2, "Indiquez un mot-clé principal.").max(100),
  secondaryKeywords: z.array(z.string().trim().min(1).max(80)).max(5).default([]),
  categoryName: z.string().trim().max(120).default(""),
  audience: z.string().trim().min(2, "Précisez le public cible.").max(160),
  length: z.enum(["short", "medium", "long"]).default("medium"),
  tone: z.enum(["professionnel", "pedagogique", "commercial", "informatif", "journalistique"]).default("pedagogique"),
  objective: z.enum(["informer", "expliquer", "comparer", "conseiller", "vendre"]).default("informer"),
  featuredProductTitle: z.string().trim().max(160).default(""),
  featuredProductSlug: z.string().trim().max(160).default(""),
});
export type GenerateArticleInput = z.infer<typeof generateArticleInputSchema>;

export const generatedArticleSchema = z.object({
  title: z.string().trim().min(3).max(140),
  slug: z.string().trim().min(2).max(120),
  excerpt: z.string().trim().min(10).max(300),
  primaryKeyword: z.string().trim().min(2).max(100),
  secondaryKeywords: z.array(z.string().trim().min(1).max(80)).max(5),
  metaTitle: z.string().trim().min(3).max(75),
  metaDescription: z.string().trim().min(20).max(170),
  body: z.string().trim().min(200).max(30000),
  faq: z.array(faqItemSchema).length(5),
  internalLinks: z.array(internalLinkSchema).max(30),
  coverImageAlt: z.string().trim().min(5).max(200),
});
export type GeneratedArticle = z.infer<typeof generatedArticleSchema>;

export const AI_EDIT_ACTIONS = [
  "proofread",
  "rephrase",
  "shorten",
  "expand",
  "regenerate_faq",
  "improve_seo",
] as const;
export type AiEditAction = (typeof AI_EDIT_ACTIONS)[number];

export const aiEditInputSchema = z.object({
  provider: z.enum(["gemini"]).default("gemini"),
  model: geminiModelSchema,
  action: z.enum(AI_EDIT_ACTIONS),
  title: z.string().trim().max(140),
  primaryKeyword: z.string().trim().max(100).default(""),
  secondaryKeywords: z.array(z.string().trim().max(80)).max(5).default([]),
  text: z.string().trim().min(10, "Le texte à traiter est trop court.").max(30000),
  guideId: z.string().uuid().optional(),
});
export type AiEditInput = z.infer<typeof aiEditInputSchema>;

export interface AiResult<T> {
  ok: boolean;
  data: T | null;
  status: "completed" | "error" | "quota_exceeded" | "missing_key" | "invalid_key" | "busy";
  httpStatus: number | null;
  error: string | null;
  /** Avertissement affiché alors que le résultat est utilisable. */
  notice?: string;
}

export interface GuideDraftData {
  id?: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  metaTitle: string;
  metaDescription: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  coverImageUrl: string;
  coverImageAlt: string;
  faq: FaqItem[];
  internalLinks: InternalLinkItem[];
  isPublished: boolean;
  publishedAt: string | null;
  aiGenerated: boolean;
  aiProvider: string | null;
  aiModel: string | null;
}

export function parseFaqJson(raw: unknown): FaqItem[] {
  const res = z.array(faqItemSchema).safeParse(raw);
  return res.success ? res.data : [];
}

export function parseLinksJson(raw: unknown): InternalLinkItem[] {
  const res = z.array(internalLinkSchema).safeParse(raw);
  return res.success ? res.data.filter((l) => isInternalPath(l.path)) : [];
}
