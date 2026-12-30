import { parse } from "node-html-parser";
import { z } from "zod";
import { type ExtractedSource, countWords } from "./articles";

/** Refus expliqué en français, affichable tel quel à l'éditeur. */
export class SourceError extends Error {}

const AGENT = "DigitalMarketBot";
const UA = `Mozilla/5.0 (compatible; ${AGENT}/1.0; +https://digital-market-ia.lovable.app/contact)`;
const MAX_HTML = 2 * 1024 * 1024;
const MAX_TEXT = 20_000;
const TIMEOUT_MS = 12_000;

export type Resolver = (host: string) => Promise<string[]>;

/** Seules les adresses routables sur Internet sont acceptées : tout le reste est refusé par défaut. */
export function isPublicIp(ip: string): boolean {
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (v4) {
    const [a, b, c, d] = v4.slice(1).map(Number) as [number, number, number, number];
    if ([a, b, c, d].some((n) => n > 255)) return false;
    return !(
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) ||
      (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
      (a === 203 && b === 0 && c === 113)
    );
  }
  const v6 = ip.toLowerCase().replace(/^\[|\]$/g, "");
  if (!v6.includes(":")) return false;
  const [first = "", second = ""] = v6.split(":");
  const head = Number.parseInt(first || "0", 16);
  // 2000::/3 uniquement, sans les plages qui enveloppent une adresse IPv4 (Teredo, 6to4) ni la documentation.
  if (head < 0x2000 || head > 0x3fff || head === 0x2002) return false;
  return !(head === 0x2001 && (Number.parseInt(second || "0", 16) < 0x200 || second === "db8"));
}

const dnsSchema = z.object({ Answer: z.array(z.object({ type: z.number(), data: z.string() })).optional() });
const resolveDns: Resolver = async (host) => {
  const ask = async (type: "A" | "AAAA") => {
    const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, {
      headers: { accept: "application/dns-json" },
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) throw new SourceError("L’adresse de ce site n’a pas pu être vérifiée. Réessayez.");
    const parsed = dnsSchema.parse(await res.json());
    return (parsed.Answer ?? []).filter((a) => a.type === 1 || a.type === 28).map((a) => a.data);
  };
  return (await Promise.all([ask("A"), ask("AAAA")])).flat();
};

export async function assertPublicUrl(raw: string, resolve: Resolver = resolveDns): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SourceError("Cette adresse n’est pas valide.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new SourceError("Seules les adresses http:// et https:// sont acceptées.");
  if (url.username || url.password) throw new SourceError("Les adresses contenant un identifiant sont refusées.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new SourceError("Ce port n’est pas autorisé.");
  const host = url.hostname.replace(/\.$/, "").toLowerCase();
  const literal = host.startsWith("[") || /^[\d.]+$/.test(host);
  if (literal) {
    if (!isPublicIp(host)) throw new SourceError("Cette adresse mène à un réseau privé : elle est refusée.");
    return url;
  }
  if (!host.includes(".") || /(^|\.)(localhost|local|internal|intranet|lan|home|corp|test|invalid|onion|arpa)$/.test(host))
    throw new SourceError("Cette adresse mène à un réseau privé : elle est refusée.");
  const ips = await resolve(host);
  if (ips.length === 0) throw new SourceError("Ce site est introuvable.");
  if (!ips.every(isPublicIp)) throw new SourceError("Cette adresse mène à un réseau privé : elle est refusée.");
  return url;
}

export interface FetchDeps { fetcher?: typeof fetch; resolve?: Resolver }
interface Fetched { status: number; headers: Headers; bytes: Uint8Array; url: string }

/** Chaque redirection repasse par le même contrôle ; taille et durée sont plafonnées. */
export async function guardedFetch(raw: string, opts: { accept: RegExp; maxBytes: number }, deps: FetchDeps = {}): Promise<Fetched> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let target = raw;
  for (let hop = 0; hop < 5; hop++) {
    const url = await assertPublicUrl(target, deps.resolve);
    let res: Response;
    try {
      res = await (deps.fetcher ?? fetch)(url.href, { redirect: "manual", signal, headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5", "Accept-Language": "fr,en;q=0.8" } });
    } catch (e) {
      throw new SourceError(signal.aborted || (e instanceof Error && e.name === "TimeoutError") ? "Ce site met trop de temps à répondre." : "Ce site ne répond pas.");
    }
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      await res.body?.cancel();
      if (!next) throw new SourceError("Cette page redirige vers une adresse inconnue.");
      target = new URL(next, url).href;
      continue;
    }
    const type = res.headers.get("content-type") ?? "";
    if (res.ok && !opts.accept.test(type)) {
      await res.body?.cancel();
      throw new SourceError("Ce lien ne mène pas à une page web lisible.");
    }
    const chunks: Uint8Array[] = [];
    let size = 0;
    const reader = res.body?.getReader();
    try {
      while (reader) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > opts.maxBytes) {
          await reader.cancel();
          throw new SourceError("Cette page est trop lourde pour être lue.");
        }
        chunks.push(value);
      }
    } catch (e) {
      if (e instanceof SourceError) throw e;
      throw new SourceError("La lecture de cette page a été interrompue.");
    }
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const c of chunks) { bytes.set(c, at); at += c.byteLength; }
    return { status: res.status, headers: res.headers, bytes, url: url.href };
  }
  throw new SourceError("Cette page redirige trop de fois.");
}

/** Règle la plus longue applicable à notre robot, sinon au groupe « * ». */
export function robotsAllows(txt: string, path: string, agent = AGENT): boolean {
  const groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[] = [];
  let open = false;
  for (const line of txt.split(/\r?\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(line);
    if (!m) continue;
    const key = m[1]!.toLowerCase();
    const value = m[2]!.trim();
    if (key === "user-agent") {
      if (!open) groups.push({ agents: [], rules: [] });
      groups[groups.length - 1]!.agents.push(value.toLowerCase());
      open = true;
    } else if (key === "allow" || key === "disallow") {
      open = false;
      if (value && groups.length) groups[groups.length - 1]!.rules.push({ allow: key === "allow", path: value });
    }
  }
  const own = groups.filter((g) => g.agents.some((a) => a !== "*" && agent.toLowerCase().includes(a)));
  const rules = (own.length ? own : groups.filter((g) => g.agents.includes("*"))).flatMap((g) => g.rules);
  let best = { allow: true, len: -1 };
  for (const r of rules) {
    const re = new RegExp(`^${r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\\\$$/, "$")}`);
    if (re.test(path) && (r.path.length > best.len || (r.path.length === best.len && r.allow))) best = { allow: r.allow, len: r.path.length };
  }
  return best.allow;
}

function decode(bytes: Uint8Array, type: string): string {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 2048));
  const charset = /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1] ?? "utf-8";
  try {
    return new TextDecoder(charset).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

const NOISE = "script,style,noscript,svg,nav,footer,aside,form,iframe,button,figure,template,[hidden],[aria-hidden=true]";
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const isoDate = (raw: unknown) => {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(raw.trim())) return "";
  const t = Date.parse(raw.trim());
  return Number.isNaN(t) || t > Date.now() + 86_400_000 ? "" : new Date(t).toISOString();
};

function jsonLdNodes(raw: string[]): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  const walk = (v: unknown, depth: number) => {
    if (depth > 5 || !v || typeof v !== "object") return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    const o = v as Record<string, unknown>;
    if (o["@type"]) out.push(o);
    walk(o["@graph"], depth + 1);
    walk(o["mainEntity"], depth + 1);
  };
  for (const text of raw) {
    try { walk(JSON.parse(text), 0); } catch { /* données structurées illisibles : ignorées */ }
  }
  return out;
}

function authorName(v: unknown): string {
  const list = Array.isArray(v) ? v : [v];
  const names = list.map((a) => (typeof a === "string" ? a : a && typeof a === "object" && typeof (a as { name?: unknown }).name === "string" ? (a as { name: string }).name : ""));
  return clean(names.filter((n) => n && !/^https?:/i.test(n)).join(", ")).slice(0, 200);
}

/** Lit titre, auteur, date et texte principal, sans rien compléter de ce que la page n'indique pas. */
export function extractPage(html: string, pageUrl: string) {
  const root = parse(html, { blockTextElements: { script: true, style: false, noscript: false, pre: true } });
  const meta = (...names: string[]) => {
    for (const n of names) {
      const v = root.querySelector(`meta[property="${n}"]`)?.getAttribute("content") ?? root.querySelector(`meta[name="${n}"]`)?.getAttribute("content");
      if (v?.trim()) return clean(v);
    }
    return "";
  };
  const nodes = jsonLdNodes(root.querySelectorAll('script[type="application/ld+json"]').map((s) => s.rawText));
  const article = nodes.find((n) => /Article|BlogPosting|Report/.test(String(n["@type"])));
  const free = [article, ...nodes].map((n) => n?.["isAccessibleForFree"]).find((v) => v !== undefined);
  const canonicalRaw = root.querySelector('link[rel="canonical"]')?.getAttribute("href");
  let canonical = pageUrl;
  try {
    const c = new URL(canonicalRaw ?? "", pageUrl);
    // Une page ne peut pas se déclarer originaire d'un autre site.
    if (canonicalRaw && /^https?:$/.test(c.protocol) && c.hostname.replace(/^www\./, "") === new URL(pageUrl).hostname.replace(/^www\./, "")) canonical = c.href;
  } catch { /* canonique invalide : l'adresse lue est conservée */ }
  const title = meta("og:title") || clean(root.querySelector("h1")?.text ?? "") || clean(root.querySelector("title")?.text ?? "");
  const publishedAt = isoDate(article?.["datePublished"]) || isoDate(meta("article:published_time", "datePublished", "date", "dc.date", "DC.date.issued")) || isoDate(root.querySelector('[itemprop="datePublished"]')?.getAttribute("datetime") ?? root.querySelector('[itemprop="datePublished"]')?.getAttribute("content"));
  const author = authorName(article?.["author"]) || (/^https?:/i.test(meta("author")) ? "" : meta("author").slice(0, 200));
  const reserved = /^1$/.test(meta("tdm-reservation")) || /\bnoai\b/i.test(meta("robots"));

  root.querySelectorAll(NOISE).forEach((n) => n.remove());
  let best = root.querySelector("article") ?? root.querySelector("main") ?? root;
  const scores = new Map<typeof best, number>();
  for (const p of root.querySelectorAll("p")) {
    const parent = p.parentNode as typeof best | null;
    if (parent) scores.set(parent, (scores.get(parent) ?? 0) + clean(p.text).length);
  }
  const inBest = best.querySelectorAll("p").reduce((n, p) => n + clean(p.text).length, 0);
  for (const [node, score] of scores) if (score > inBest * 1.2 && score > 400) best = node;
  const seen = new Set<string>();
  let text = "";
  for (const el of best.querySelectorAll("h2,h3,p,li,blockquote")) {
    const t = clean(el.text);
    if (t.length < (/^H/.test(el.tagName) ? 3 : 25) || seen.has(t)) continue;
    seen.add(t);
    text += `${text ? "\n" : ""}${t}`;
    if (text.length > MAX_TEXT) break;
  }
  return { title: title.slice(0, 300), author, publishedAt, canonical, text: text.slice(0, MAX_TEXT), paywalled: free === false || /^false$/i.test(String(free ?? "")), reserved };
}

export async function readSource(requestedUrl: string, deps: FetchDeps = {}): Promise<ExtractedSource> {
  const base: ExtractedSource = { requestedUrl, url: requestedUrl, title: requestedUrl, author: "", publishedAt: "", domain: "", official: false, ok: false, problem: "", text: "", words: 0 };
  try {
    const url = await assertPublicUrl(requestedUrl, deps.resolve);
    base.domain = url.hostname.replace(/^www\./, "");
    const robots = await guardedFetch(new URL("/robots.txt", url).href, { accept: /text\/plain|octet-stream|^$/i, maxBytes: 512 * 1024 }, deps).catch(() => null);
    if (robots?.status === 200 && !robotsAllows(new TextDecoder().decode(robots.bytes), url.pathname + url.search))
      throw new SourceError("Ce site demande aux robots de ne pas lire cette page. Ouvrez-la vous-même et choisissez une autre source.");
    const page = await guardedFetch(url.href, { accept: /text\/html|application\/xhtml\+xml/i, maxBytes: MAX_HTML }, deps);
    base.domain = new URL(page.url).hostname.replace(/^www\./, "");
    if (page.status === 404 || page.status === 410) throw new SourceError("Cette page n’existe plus.");
    if ([401, 402, 403, 429, 451].includes(page.status)) throw new SourceError("Ce site refuse l’accès à cette page (abonnement, connexion ou protection).");
    if (page.status >= 400) throw new SourceError(`Ce site renvoie une erreur (${page.status}).`);
    const info = extractPage(decode(page.bytes, page.headers.get("content-type") ?? ""), page.url);
    Object.assign(base, { url: info.canonical, title: info.title || base.domain, author: info.author, publishedAt: info.publishedAt });
    if (info.reserved || page.headers.get("tdm-reservation") === "1") throw new SourceError("L’éditeur de ce site s’oppose à la réutilisation automatique de ses textes.");
    if (info.paywalled) throw new SourceError("Cet article est réservé aux abonnés : son contenu n’est pas utilisé.");
    const words = countWords(info.text);
    if (words < 80) throw new SourceError("Trop peu de texte lisible : page protégée, vidéo ou contenu chargé après coup.");
    return { ...base, text: info.text, words, ok: true };
  } catch (e) {
    if (!(e instanceof SourceError)) console.error("[sources] lecture impossible", e instanceof Error ? e.name : "erreur");
    return { ...base, problem: e instanceof SourceError ? e.message : "Cette page n’a pas pu être lue." };
  }
}

export function inspectHtml(html: string) {
  const root = parse(html, { blockTextElements: { script: true, style: false, noscript: false } });
  const attr = (sel: string, name: string) => root.querySelector(sel)?.getAttribute(name)?.trim() ?? "";
  const jsonLd: string[] = [];
  let invalidJsonLd = 0;
  for (const s of root.querySelectorAll('script[type="application/ld+json"]')) {
    try { jsonLd.push(String((JSON.parse(s.rawText) as Record<string, unknown>)["@type"] ?? "?")); } catch { invalidJsonLd++; }
  }
  return {
    title: clean(root.querySelector("title")?.text ?? ""),
    description: attr('meta[name="description"]', "content"),
    canonical: attr('link[rel="canonical"]', "href"),
    robots: attr('meta[name="robots"]', "content") || "index, follow",
    h1: root.querySelectorAll("h1").length,
    ogImage: attr('meta[property="og:image"]', "content"),
    jsonLd,
    invalidJsonLd,
    missingAlt: root.querySelectorAll("img").filter((i) => i.getAttribute("alt") === undefined).length,
  };
}
