import { similarity, tokens } from "./articles";

export const PAGE_TYPES = { page: "Pages du site", guide: "Guides", actualite: "Actualités", topic: "Thèmes d’actualité", category: "Catégories", product: "Produits" } as const;
export type PageType = keyof typeof PAGE_TYPES;
export interface SeoPage {
  type: PageType;
  id: string;
  path: string;
  label: string;
  title: string;
  description: string;
  keyword: string;
  keywords: string[];
  hasImage: boolean;
  alt: string;
  words: number;
  links: string[];
  sources: number;
  author: string;
  noindex: boolean;
  /** En ligne : seules ces pages comptent dans les indicateurs. */
  live: boolean;
  updatedAt: string | null;
}
export type Severity = "haute" | "moyenne" | "basse";
export interface SeoIssue { path: string; severity: Severity; code: string; message: string }

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const isArticle = (p: SeoPage) => p.type === "guide" || p.type === "actualite";
export const indexable = (p: SeoPage) => p.live && !p.noindex;

/** Contrôles calculés sur le contenu réel. Les brouillons et pages non indexables ne sont pas comptés. */
export function auditPages(all: SeoPage[], extraPaths: string[] = []): SeoIssue[] {
  const pages = all.filter(indexable);
  const known = new Set([...all.filter((p) => p.live).map((p) => p.path), ...extraPaths]);
  const count = (get: (p: SeoPage) => string) => {
    const m = new Map<string, number>();
    for (const p of pages) if (get(p).trim()) m.set(key(get(p)), (m.get(key(get(p))) ?? 0) + 1);
    return m;
  };
  const titles = count((p) => p.title);
  const descriptions = count((p) => p.description);
  const out: SeoIssue[] = [];
  for (const p of pages) {
    const add = (severity: Severity, code: string, message: string) => out.push({ path: p.path, severity, code, message });
    if (!p.title.trim()) add("haute", "titre-absent", "Titre SEO absent");
    else {
      if ((titles.get(key(p.title)) ?? 0) > 1) add("haute", "titre-double", "Titre identique à celui d’une autre page");
      if (p.title.length > 65) add("moyenne", "titre-long", `Titre de ${p.title.length} caractères : Google le coupera vers 60`);
      else if (p.title.length < 15) add("basse", "titre-court", "Titre très court");
    }
    if (!p.description.trim()) add("haute", "description-absente", "Meta description absente");
    else {
      if ((descriptions.get(key(p.description)) ?? 0) > 1) add("haute", "description-double", "Description identique à celle d’une autre page");
      if (p.description.length > 170) add("moyenne", "description-longue", `Description de ${p.description.length} caractères : elle sera coupée`);
      else if (p.description.length < 70) add("basse", "description-courte", "Description courte");
    }
    if (p.hasImage && !p.alt.trim()) add("haute", "alt-absent", "Image sans texte alternatif");
    for (const l of p.links) if (!known.has(l.split(/[?#]/)[0]!)) add("haute", "lien-casse", `Lien interne vers une page introuvable : ${l}`);
    if (isArticle(p)) {
      if (!p.keyword.trim()) add("moyenne", "mot-cle-absent", "Aucun mot-clé principal");
      if (!p.hasImage) add("moyenne", "image-absente", "Pas d’image de couverture");
      if (p.words < 250) add("moyenne", "texte-court", `Texte court : ${p.words} mots`);
      if (p.links.length === 0) add("basse", "maillage-absent", "Aucun lien vers une autre page du site");
    }
    if (p.type === "actualite") {
      if (p.sources === 0) add("haute", "source-absente", "Actualité sans source");
      if (!p.author.trim()) add("haute", "auteur-absent", "Actualité sans auteur");
    }
  }
  return out;
}

/** Score interne : part des pages sans problème haut ni moyen. Ce n'est pas une note de Google. */
export function internalScore(all: SeoPage[], issues: SeoIssue[]): number {
  const pages = all.filter(indexable);
  if (pages.length === 0) return 0;
  const bad = new Set(issues.filter((i) => i.severity !== "basse").map((i) => i.path));
  return Math.round((100 * pages.filter((p) => !bad.has(p.path)).length) / pages.length);
}

const subject = (p: SeoPage) => `${p.label} ${p.keyword} ${p.keywords.join(" ")}`;
const shared = (a: string, b: string) => { const y = tokens(b); return [...tokens(a)].filter((w) => y.has(w)); };

export interface Overlap { a: SeoPage; b: SeoPage; percent: number; common: string[]; advice: string }
/** Pages qui visent le même sujet : proposition seulement, jamais de fusion automatique. */
export function findOverlaps(all: SeoPage[]): Overlap[] {
  const pages = all.filter((p) => isArticle(p));
  const out: Overlap[] = [];
  for (let i = 0; i < pages.length; i++)
    for (let j = i + 1; j < pages.length; j++) {
      const a = pages[i]!;
      const b = pages[j]!;
      const sameKeyword = Boolean(a.keyword.trim()) && key(a.keyword) === key(b.keyword);
      const s = similarity(subject(a), subject(b));
      if (!sameKeyword && s < 0.4) continue;
      out.push({
        a, b,
        percent: Math.round(s * 100),
        common: shared(subject(a), subject(b)).slice(0, 8),
        advice: s >= 0.7 ? "Sujets presque identiques : gardez l’article le plus complet, reprenez-y le meilleur de l’autre, puis redirigez." : sameKeyword ? "Même mot-clé principal : donnez à chaque article un mot-clé et un angle différents." : "Sujets proches : précisez l’angle de chacun et reliez-les entre eux.",
      });
    }
  return out.sort((x, y) => y.percent - x.percent).slice(0, 50);
}

export interface LinkIdea { from: SeoPage; to: SeoPage; anchor: string; reason: string; score: number }
/** Trois liens au plus par article, uniquement vers des pages en ligne qui partagent son sujet. */
export function suggestLinks(all: SeoPage[], refused: Set<string> = new Set()): LinkIdea[] {
  const targets = all.filter((p) => indexable(p) && p.type !== "page");
  return all.filter(isArticle).flatMap((from) =>
    targets
      .filter((to) => to.path !== from.path && !from.links.includes(to.path) && !refused.has(`${from.path}>${to.path}`))
      .map((to) => {
        const common = shared(subject(from), subject(to));
        return { from, to, anchor: to.label, score: similarity(subject(from), subject(to)), reason: `Sujet commun : ${common.slice(0, 5).join(", ")}`, n: common.length };
      })
      .filter((x) => x.n >= 2 && x.score >= 0.08)
      .sort((x, y) => y.score - x.score)
      .slice(0, 3)
      .map(({ n: _n, ...x }) => x),
  );
}

/** Une ligne par mot-clé ; guillemets et séparateur « ; » compris, comme les exports d'Excel en français. */
export function parseKeywordCsv(text: string): { expression: string; category: string; intent: string }[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const sep = (src.split("\n")[0] ?? "").includes(";") ? ";" : ",";
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const seen = new Set<string>();
  return rows.flatMap((r, i) => {
    const expression = (r[0] ?? "").trim().slice(0, 120);
    if (expression.length < 2 || (i === 0 && /^(expression|mot.?cl[ée])/i.test(expression)) || seen.has(key(expression))) return [];
    seen.add(key(expression));
    const intent = (r[2] ?? "").trim().toLowerCase();
    return [{ expression, category: (r[1] ?? "").trim().slice(0, 120), intent: ["informationnelle", "commerciale", "transactionnelle", "navigationnelle"].includes(intent) ? intent : "informationnelle" }];
  });
}
/** Une cellule qui commence par = + - @ serait exécutée comme formule par un tableur. */
export const csvCell = (v: string) => `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
