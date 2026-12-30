import { z } from "zod";

/** Catégorie « Ebooks et guides » : même identifiant que la règle de publication en base (check_ebook_ready). */
export const EBOOK_CATEGORY_ID = "c0000000-0000-4000-8000-000000000001";

export const EBOOK_LANGUAGES = [
  { value: "fr", label: "Français" }, { value: "nl", label: "Néerlandais" }, { value: "en", label: "Anglais" },
  { value: "de", label: "Allemand" }, { value: "es", label: "Espagnol" }, { value: "it", label: "Italien" }, { value: "ar", label: "Arabe" },
] as const;
export const EBOOK_LEVELS = [
  { value: "tous", label: "Tous niveaux" }, { value: "debutant", label: "Débutant" },
  { value: "intermediaire", label: "Intermédiaire" }, { value: "avance", label: "Avancé" },
] as const;
export const EBOOK_LICENSES = [
  { value: "personnel", label: "Usage personnel uniquement" },
  { value: "professionnel", label: "Usage personnel et professionnel, sans revente" },
  { value: "revente", label: "Revente autorisée" },
] as const;
export const EBOOK_PROTECTIONS = [
  { value: "aucune", label: "Aucune protection technique" },
  { value: "filigrane", label: "Filigrane" },
  { value: "drm", label: "Verrou numérique (DRM)" },
] as const;
export const EBOOK_AI_USE = [
  { value: "aucune", label: "Écrit sans IA" },
  { value: "assistee", label: "Écrit avec l’aide de l’IA, relu par l’auteur" },
  { value: "generee", label: "Principalement généré par IA" },
] as const;
export const EBOOK_ACCESS = [
  { value: "texte", label: "Texte lisible par un lecteur d’écran" },
  { value: "sommaire", label: "Sommaire cliquable" },
  { value: "images", label: "Images décrites" },
  { value: "taille", label: "Taille du texte réglable" },
] as const;

/** Vérifie la clé de contrôle d'un ISBN à 10 ou 13 chiffres. */
export function isValidIsbn(input: string): boolean {
  const s = input.replace(/[\s-]/g, "").toUpperCase();
  if (/^\d{9}[\dX]$/.test(s)) return [...s].reduce((sum, c, i) => sum + (10 - i) * (c === "X" ? 10 : Number(c)), 0) % 11 === 0;
  if (/^97[89]\d{10}$/.test(s)) return [...s].reduce((sum, c, i) => sum + Number(c) * (i % 2 ? 3 : 1), 0) % 10 === 0;
  return false;
}

const text = (max: number) => z.string().trim().max(max).catch("");
/** Lecture tolérante : une valeur inattendue en base est ignorée au lieu de casser la fiche. */
const ebookSchema = z.object({
  subtitle: text(160),
  authors: text(200),
  authorBio: text(1200),
  publisher: text(120),
  edition: text(60),
  publicationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).catch(""),
  language: text(5),
  pages: z.number().int().min(1).max(5000).nullable().catch(null),
  isbn: z.string().refine(isValidIsbn).catch(""),
  otherFormats: text(80),
  level: text(20),
  audience: text(600),
  prerequisites: text(400),
  toc: text(5000),
  license: text(20),
  protection: text(20),
  updates: text(300),
  aiUse: text(20),
  accessibility: z.array(z.string()).catch([]),
  rightsConfirmed: z.boolean().catch(false),
});
export type Ebook = z.infer<typeof ebookSchema>;
export const parseEbook = (raw: unknown): Ebook => ebookSchema.parse(raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {});

export const labelOf = (options: readonly { value: string; label: string }[], value: string) => options.find((o) => o.value === value)?.label ?? "";
export const chapters = (toc: string) => toc.split("\n").map((l) => l.trim()).filter(Boolean);

export interface EbookCheck { label: string; done: boolean; required: boolean }
/** Les éléments obligatoires sont aussi exigés en base au moment de soumettre ou de publier. */
export function ebookChecklist(p: { ebook: unknown; cover_path: string | null; preview_path: string | null; highlights: string[]; description: string }, fileCount: number): EbookCheck[] {
  const e = parseEbook(p.ebook);
  const must = (label: string, done: boolean) => ({ label, done, required: true });
  const nice = (label: string, done: boolean) => ({ label, done, required: false });
  return [
    must("Image de couverture", Boolean(p.cover_path)),
    must("Auteur", Boolean(e.authors)),
    must("Langue", Boolean(e.language)),
    must("Sommaire", chapters(e.toc).length > 0),
    must("Fichier à livrer", fileCount > 0),
    must("Droits confirmés", e.rightsConfirmed),
    nice("Extrait gratuit", Boolean(p.preview_path)),
    nice("Description d’au moins 600 caractères", p.description.length >= 600),
    nice("Au moins 3 points clés", p.highlights.length >= 3),
    nice("Nombre de pages", e.pages !== null),
    nice("Niveau et public visé", Boolean(e.level && e.audience)),
    nice("Présentation de l’auteur", Boolean(e.authorBio)),
    nice("Licence et protection", Boolean(e.license && e.protection)),
    nice("Usage de l’IA", Boolean(e.aiUse)),
    nice("Accessibilité", e.accessibility.length > 0),
  ];
}

/** Adresse publique d'une couverture ou d'un extrait ; le nom de fichier change à chaque remplacement et renouvelle le cache. */
export const mediaUrl = (productId: string, kind: "cover" | "preview", path: string | null) =>
  path ? `/api/public/product-media/${productId}/${kind}?v=${path.split("/")[1]?.slice(0, 8) ?? "1"}` : null;
