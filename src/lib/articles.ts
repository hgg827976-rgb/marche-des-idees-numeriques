import { z } from "zod";
import { faqItemSchema, geminiModelSchema, internalLinkSchema } from "./ai-studio.types";

/** Rubrique d'actualité : nom et adresse uniques, repris partout. */
export const NEWS_NAME = "Actualité IA & Tech";
export const NEWS_PATH = "/actualite-ia-tech";
export const articlePath = (section: string, slug: string) => `${section === "actualite" ? NEWS_PATH : "/guides"}/${slug}`;
export const topicPath = (slug: string) => `${NEWS_PATH}/themes/${slug}`;

export const WORKFLOW = [
  { value: "draft", label: "Brouillon", tone: "neutral" },
  { value: "review", label: "À relire", tone: "warning" },
  { value: "validated", label: "Validé", tone: "info" },
  { value: "published", label: "Publié", tone: "success" },
  { value: "archived", label: "Archivé", tone: "neutral" },
] as const;

export const FACT_STATUS = {
  confirme: { label: "Confirmé", tone: "success" },
  rapporte: { label: "Rapporté", tone: "info" },
  incertain: { label: "Incertain", tone: "warning" },
} as const;

export const NEWS_FORMATS = [
  { value: "breve", label: "Brève : l’essentiel en 300 mots", words: 300, plan: "une introduction puis 2 ou 3 sections H2 courtes" },
  { value: "article", label: "Article : faits et contexte, 600 mots", words: 600, plan: "une introduction puis 3 ou 4 sections H2 : les faits, le contexte, ce que cela change pour le lecteur" },
  { value: "analyse", label: "Analyse : enjeux et limites, 900 mots", words: 900, plan: "une introduction puis 4 ou 5 sections H2, avec des H3 : faits, contexte, conséquences, limites et questions ouvertes" },
  { value: "pratique", label: "Pratique : ce qu’il faut faire, 600 mots", words: 600, plan: "une introduction puis 3 ou 4 sections H2 : ce qui change, qui est concerné, quoi faire étape par étape" },
] as const;

export const LICENSES = [
  { value: "Création originale", label: "Création originale : j’en suis l’auteur" },
  { value: "Autorisation écrite", label: "Autorisation écrite de l’auteur" },
  { value: "Kit presse", label: "Kit presse autorisant cet usage" },
  { value: "Licence commerciale", label: "Licence achetée ou banque d’images" },
  { value: "Illustration générée par IA", label: "Illustration générée par IA" },
  { value: "CC0", label: "CC0 ou domaine public" },
  { value: "CC BY", label: "Creative Commons BY" },
  { value: "CC BY-SA", label: "Creative Commons BY-SA" },
] as const;

const httpUrl = z.string().trim().max(2000).regex(/^https?:\/\/[^\s]+$/i, "Adresse web invalide.");
const isoOrEmpty = z.string().trim().max(40).refine((v) => v === "" || !Number.isNaN(Date.parse(v)));

export const sourceSchema = z.object({
  url: httpUrl,
  title: z.string().trim().min(1).max(300),
  author: z.string().trim().max(200).default(""),
  publishedAt: isoOrEmpty.default(""),
  domain: z.string().trim().max(253).default(""),
  /** Coché par l'éditeur : communiqué, documentation ou site de l'organisme concerné. */
  official: z.boolean().default(false),
});
export type ArticleSource = z.infer<typeof sourceSchema>;

export const factSchema = z.object({
  text: z.string().trim().min(3).max(500),
  status: z.enum(["confirme", "rapporte", "incertain"]),
  sources: z.array(z.number().int().min(1).max(20)).max(20).default([]),
});
export type KeyFact = z.infer<typeof factSchema>;

export const timelineSchema = z.object({
  date: z.string().trim().min(2).max(60),
  text: z.string().trim().min(3).max(300),
  sources: z.array(z.number().int().min(1).max(20)).max(20).default([]),
});
export type TimelineItem = z.infer<typeof timelineSchema>;

/** Une ligne illisible ne doit pas faire disparaître les autres. */
function parseList<T>(schema: z.ZodType<T>, raw: unknown): T[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    const res = schema.safeParse(item);
    return res.success ? [res.data] : [];
  });
}
export const parseSources = (raw: unknown) => parseList<ArticleSource>(sourceSchema as z.ZodType<ArticleSource>, raw);
export const parseFacts = (raw: unknown) => parseList<KeyFact>(factSchema as z.ZodType<KeyFact>, raw);
export const parseTimeline = (raw: unknown) => parseList<TimelineItem>(timelineSchema as z.ZodType<TimelineItem>, raw);

export interface ArticleNotes {
  contradictions: string[];
  warnings: string[];
  imagePrompt: string;
  visualIdeas: string[];
}
export const notesSchema = z.object({
  contradictions: z.array(z.string()).catch([]),
  warnings: z.array(z.string()).catch([]),
  imagePrompt: z.string().catch(""),
  visualIdeas: z.array(z.string()).catch([]),
});

/** Page lue, telle que montrée à l'éditeur avant rédaction. */
export interface ExtractedSource extends ArticleSource {
  requestedUrl: string;
  ok: boolean;
  /** Motif en clair quand la page n'est pas utilisable. */
  problem: string;
  text: string;
  words: number;
}

export const usedSourceSchema = sourceSchema.extend({ text: z.string().trim().min(100).max(24_000) });
export type UsedSource = z.infer<typeof usedSourceSchema>;

export const newsInputSchema = z.object({
  model: geminiModelSchema,
  sources: z.array(usedSourceSchema).min(1, "Sélectionnez au moins une source.").max(6),
  format: z.enum(["breve", "article", "analyse", "pratique"]).default("article"),
  angle: z.string().trim().max(300).default(""),
  audience: z.string().trim().max(160).default("Grand public francophone"),
});
export type NewsInput = z.infer<typeof newsInputSchema>;

export const newsArticleSchema = z.object({
  title: z.string().trim().min(5).max(140),
  slug: z.string().trim().max(200),
  excerpt: z.string().trim().min(20).max(300),
  body: z.string().trim().min(300).max(30_000),
  keyFacts: z.array(factSchema).max(12),
  timeline: z.array(timelineSchema).max(12),
  faq: z.array(faqItemSchema).max(6),
  contradictions: z.array(z.string().trim().max(500)).max(10),
  primaryKeyword: z.string().trim().min(2).max(100),
  secondaryKeywords: z.array(z.string().trim().min(1).max(80)).max(5),
  metaTitle: z.string().trim().min(3).max(75),
  metaDescription: z.string().trim().min(20).max(170),
  coverImageAlt: z.string().trim().max(200),
  imagePrompt: z.string().trim().max(1200),
  visualIdeas: z.array(z.string().trim().max(200)).max(5),
});
export type NewsArticle = z.infer<typeof newsArticleSchema>;

export const articleActionSchema = z.object({
  model: geminiModelSchema,
  action: z.enum(["section", "variants"]),
  title: z.string().trim().max(140),
  body: z.string().trim().min(50, "Le texte est trop court.").max(30_000),
  /** Titre H2 de la section à réécrire. */
  heading: z.string().trim().max(200).default(""),
  instruction: z.string().trim().max(300).default(""),
  sources: z.array(usedSourceSchema).max(6).default([]),
  guideId: z.uuid().optional(),
});
export type ArticleAction = z.infer<typeof articleActionSchema>;

/** Contenu d'un article dans l'éditeur, guide ou actualité. */
export interface ArticleDraft {
  id: string | null;
  section: "guide" | "actualite";
  topicId: string | null;
  workflowStatus: string;
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  authorName: string;
  sources: ArticleSource[];
  keyFacts: KeyFact[];
  timeline: TimelineItem[];
  faq: z.infer<typeof faqItemSchema>[];
  internalLinks: z.infer<typeof internalLinkSchema>[];
  primaryKeyword: string;
  secondaryKeywords: string[];
  metaTitle: string;
  metaDescription: string;
  noindex: boolean;
  coverPath: string | null;
  coverImageUrl: string;
  coverImageAlt: string;
  coverCaption: string;
  coverCredit: string;
  coverLicense: string;
  coverSourceUrl: string;
  isPublished: boolean;
  publishedAt: string | null;
  contentUpdatedAt: string | null;
  aiGenerated: boolean;
  aiModel: string | null;
  notes: ArticleNotes;
}
export const EMPTY_NOTES: ArticleNotes = { contradictions: [], warnings: [], imagePrompt: "", visualIdeas: [] };
export const EMPTY_ARTICLE: ArticleDraft = {
  id: null, section: "actualite", topicId: null, workflowStatus: "draft", title: "", slug: "", excerpt: "", body: "", authorName: "",
  sources: [], keyFacts: [], timeline: [], faq: [], internalLinks: [], primaryKeyword: "", secondaryKeywords: [], metaTitle: "", metaDescription: "",
  noindex: false, coverPath: null, coverImageUrl: "", coverImageAlt: "", coverCaption: "", coverCredit: "", coverLicense: "", coverSourceUrl: "",
  isPublished: false, publishedAt: null, contentUpdatedAt: null, aiGenerated: false, aiModel: null, notes: EMPTY_NOTES,
};

export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
export const readingMinutes = (text: string) => Math.max(1, Math.ceil(countWords(text) / 220));

const plain = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\[\d[\d,\s]*\]/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const STOP = new Set("le la les un une des du de d l et ou en au aux a pour par sur dans avec sans ce ces cette que qui quoi comment son sa ses est sont plus votre vos nos notre the of and to in for on".split(" "));
export const tokens = (text: string) => new Set(plain(text).split(" ").filter((w) => w.length > 1 && !STOP.has(w)));
/** Part de mots importants en commun, de 0 à 1. */
export function similarity(a: string, b: string): number {
  const x = tokens(a);
  const y = tokens(b);
  if (x.size === 0 || y.size === 0) return 0;
  let common = 0;
  for (const w of x) if (y.has(w)) common++;
  return common / (x.size + y.size - common);
}

const RUN = 12;
/** Passages d'au moins 12 mots identiques à une source : signe d'une copie, pas d'une synthèse. */
export function copiedPassages(body: string, sources: { text: string }[]): string[] {
  const grams = new Set<string>();
  for (const s of sources) {
    const w = plain(s.text).split(" ");
    for (let i = 0; i + RUN <= w.length; i++) grams.add(w.slice(i, i + RUN).join(" "));
  }
  const w = plain(body).split(" ");
  const found: string[] = [];
  for (let i = 0; i + RUN <= w.length; ) {
    if (!grams.has(w.slice(i, i + RUN).join(" "))) { i++; continue; }
    let end = i + RUN;
    while (end < w.length && grams.has(w.slice(end - RUN + 1, end + 1).join(" "))) end++;
    found.push(w.slice(i, end).join(" "));
    i = end;
  }
  return found;
}

const DAY = 86_400_000;
export function sourceWarnings(sources: ArticleSource[], now = Date.now()): string[] {
  const out: string[] = [];
  for (const s of sources) {
    if (!s.publishedAt) out.push(`« ${s.title} » n’indique pas de date : vérifiez qu’il s’agit bien d’une information récente.`);
    else {
      const age = Math.floor((now - Date.parse(s.publishedAt)) / DAY);
      if (age > 30) out.push(`« ${s.title} » date de ${age} jours : ne présentez pas cette information comme nouvelle.`);
    }
  }
  if (new Set(sources.map((s) => s.domain)).size === 1 && !sources.some((s) => s.official))
    out.push("Un seul site est cité : cherchez une deuxième source ou la source officielle.");
  return out;
}

/** Un fait n'est « confirmé » qu'avec une source officielle ou deux sites différents. */
export function gradeFacts(facts: KeyFact[], sources: ArticleSource[]): KeyFact[] {
  return facts.map((f) => {
    const refs = [...new Set(f.sources)].filter((n) => n >= 1 && n <= sources.length);
    const used = refs.map((n) => sources[n - 1]!);
    const solid = used.some((s) => s.official) || new Set(used.map((s) => s.domain)).size >= 2;
    const status = refs.length === 0 ? "incertain" : f.status === "confirme" && !solid ? "rapporte" : f.status;
    return { ...f, sources: refs, status };
  });
}

const CITE = /\s*\[(\d+(?:\s*,\s*\d+)*)\]/g;
const mapRefs = (text: string, map: (n: number) => number | null) =>
  text.replace(CITE, (whole, list: string) => {
    const kept = [...new Set(list.split(",").map((n) => map(Number(n))).filter((n): n is number => n !== null))];
    return kept.length ? `${/^\s/.test(whole) ? " " : ""}[${kept.join(", ")}]` : "";
  });
/** Retire les renvois vers une source qui n'existe pas. */
export const cleanCitations = (body: string, count: number) => mapRefs(body, (n) => (n >= 1 && n <= count ? n : null));
/** Part de paragraphes sans aucun renvoi de source. */
export function uncitedParagraphs(body: string): number {
  return body.split(/\n\s*\n/).filter((p) => p.trim() && !p.trim().startsWith("#") && countWords(p) > 25 && !/\[\d/.test(p)).length;
}

/** Supprime une source et renumérote tous les renvois pour qu'aucun fait ne change de source. */
export function removeSource<T extends Pick<ArticleDraft, "body" | "sources" | "keyFacts" | "timeline">>(draft: T, index: number): T {
  const gone = index + 1;
  const map = (n: number) => (n === gone ? null : n > gone ? n - 1 : n);
  const refs = (list: number[]) => list.map(map).filter((n): n is number => n !== null);
  const sources = draft.sources.filter((_, i) => i !== index);
  return {
    ...draft,
    sources,
    body: mapRefs(draft.body, map),
    keyFacts: gradeFacts(draft.keyFacts.map((f) => ({ ...f, sources: refs(f.sources) })), sources),
    timeline: draft.timeline.map((t) => ({ ...t, sources: refs(t.sources) })),
  };
}

/** Découpe par titres H2 ; la section 0 est l'introduction. */
export function splitSections(body: string): { heading: string; text: string }[] {
  const out = [{ heading: "", text: "" }];
  for (const line of body.replace(/\r\n/g, "\n").split("\n")) {
    if (line.startsWith("## ")) out.push({ heading: line.slice(3).trim(), text: line });
    else out[out.length - 1]!.text += `${out[out.length - 1]!.text ? "\n" : ""}${line}`;
  }
  return out;
}
export function replaceSection(body: string, heading: string, text: string): string {
  let done = false;
  return splitSections(body)
    .map((s) => {
      if (done || s.heading !== heading) return s.text.trim();
      done = true;
      return text.trim();
    })
    .filter(Boolean)
    .join("\n\n");
}

export interface CoverRow { id: string; cover_path: string | null; cover_image_url: string }
/** Image servie seulement si l'article est en ligne ; le jeton de version évite une ancienne image en cache. */
export function coverOf(r: CoverRow): { src: string; small: string | null } | null {
  if (r.cover_path) {
    const v = r.cover_path.split("/").pop()!.slice(0, 8);
    const src = `/api/public/article-media/${r.id}?v=${v}`;
    return { src, small: `${src}&w=800` };
  }
  return /^https:\/\/[^\s]+$/i.test(r.cover_image_url) ? { src: r.cover_image_url, small: null } : null;
}

/** Version texte de l'article, avec ses sources, pour l'exporter. */
export function toMarkdown(d: ArticleDraft): string {
  return [
    `# ${d.title}`,
    d.excerpt,
    d.keyFacts.length ? `## Faits clés\n\n${d.keyFacts.map((f) => `- (${FACT_STATUS[f.status].label}) ${f.text}${f.sources.length ? ` [${f.sources.join(", ")}]` : ""}`).join("\n")}` : "",
    d.body,
    d.timeline.length ? `## Chronologie\n\n${d.timeline.map((t) => `- ${t.date} : ${t.text}`).join("\n")}` : "",
    d.faq.length ? `## Questions fréquentes\n\n${d.faq.map((f) => `### ${f.question}\n\n${f.answer}`).join("\n\n")}` : "",
    d.sources.length ? `## Sources\n\n${d.sources.map((s, i) => `${i + 1}. ${s.title}, ${s.domain}${s.publishedAt ? `, ${s.publishedAt.slice(0, 10)}` : ""} : ${s.url}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n") + "\n";
}
