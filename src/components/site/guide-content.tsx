import { Link } from "@tanstack/react-router";
import { type FaqItem, type InternalLinkItem, isInternalPath } from "@/lib/ai-studio.types";
import { type ArticleSource, FACT_STATUS, type KeyFact, type TimelineItem } from "@/lib/articles";
import { formatDate } from "@/lib/format";
import { Pill } from "./ui";

type Block =
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "p"; text: string };

function parseBody(body: string): Block[] {
  const blocks: Block[] = [];
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  let para: string[] = [];
  let list: string[] = [];
  let listType: "ul" | "ol" = "ul";

  const flushPara = () => {
    if (para.length > 0) {
      blocks.push({ type: "p", text: para.join("\n") });
      para = [];
    }
  };
  const flushList = () => {
    if (list.length > 0) {
      blocks.push({ type: listType, items: list });
      list = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
      continue;
    }
    if (line.startsWith("### ")) {
      flushPara();
      flushList();
      blocks.push({ type: "h3", text: line.slice(4).trim() });
    } else if (line.startsWith("## ")) {
      flushPara();
      flushList();
      blocks.push({ type: "h2", text: line.slice(3).trim() });
    } else if (line.startsWith("# ")) {
      flushPara();
      flushList();
      blocks.push({ type: "h2", text: line.slice(2).trim() });
    } else if (/^[-*•]\s+/.test(line)) {
      flushPara();
      if (listType !== "ul") flushList();
      listType = "ul";
      list.push(line.replace(/^[-*•]\s+/, "").trim());
    } else if (/^\d{1,2}\.\s+/.test(line) && (list.length === 0 ? line.startsWith("1.") : listType === "ol")) {
      flushPara();
      listType = "ol";
      list.push(line.replace(/^\d{1,2}\.\s+/, "").trim());
    } else {
      flushList();
      para.push(raw.trimEnd());
    }
  }
  flushPara();
  flushList();
  return blocks;
}

/** Met en gras **les mots balisés** sans interpréter d'autre HTML. */
const bold = (text: string) =>
  text.split(/\*\*([^*\n]+)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

/** Renvois [1] ou [1, 2] vers le bloc « Sources ». */
const Refs = ({ list }: { list: number[] }) => (
  <sup className="ml-0.5 whitespace-nowrap text-xs font-semibold">
    {list.map((n, i) => <span key={n}>{i > 0 && ", "}<a href={`#source-${n}`} aria-label={`Source ${n}`} className="text-primary hover:underline">{n}</a></span>)}
  </sup>
);
const inline = (text: string, sourceCount = 0) =>
  sourceCount === 0
    ? bold(text)
    : text.split(/\s*\[(\d+(?:\s*,\s*\d+)*)\]/g).map((part, i) => {
        if (i % 2 === 0) return <span key={i}>{bold(part)}</span>;
        const list = part.split(",").map(Number).filter((n) => n >= 1 && n <= sourceCount);
        return list.length ? <Refs key={i} list={list} /> : null;
      });

export function isSafeImageUrl(url: string): boolean {
  return /^https:\/\/[^\s]+$/i.test(url.trim());
}

export function GuideArticleView({
  title,
  excerpt,
  body,
  publishedAt,
  updatedAt,
  authorName,
  minutes,
  coverSmallUrl,
  coverCaption,
  coverCredit,
  coverSourceUrl,
  sources = [],
  keyFacts = [],
  timeline = [],
  coverImageUrl,
  coverImageAlt,
  faq,
  internalLinks,
  preview = false,
}: {
  title: string;
  excerpt: string;
  body: string;
  publishedAt: string | null;
  updatedAt?: string | null;
  authorName?: string;
  minutes?: number;
  coverSmallUrl?: string | null;
  coverCaption?: string;
  coverCredit?: string;
  coverSourceUrl?: string;
  sources?: ArticleSource[];
  keyFacts?: KeyFact[];
  timeline?: TimelineItem[];
  coverImageUrl?: string;
  coverImageAlt?: string;
  faq?: FaqItem[];
  internalLinks?: InternalLinkItem[];
  preview?: boolean;
}) {
  const blocks = parseBody(body);
  const safeCover = coverImageUrl && (isSafeImageUrl(coverImageUrl) || coverImageUrl.startsWith("/api/public/article-media/")) ? coverImageUrl.trim() : "";
  // Une date de mise à jour n’est montrée que si le contenu a changé un autre jour.
  const updated = updatedAt && publishedAt && formatDate(updatedAt) !== formatDate(publishedAt) && updatedAt > publishedAt ? updatedAt : null;
  const count = sources.length;
  const safeLinks = (internalLinks ?? []).filter((l) => isInternalPath(l.path));

  return (
    <article className="min-w-0">
      <h1 className={preview ? "text-2xl font-extrabold sm:text-3xl" : "mt-3 text-3xl font-extrabold sm:text-5xl"}>
        {title || "Sans titre"}
      </h1>
      {(publishedAt || authorName || minutes) && (
        <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {authorName && <span>Par <strong className="text-foreground">{authorName}</strong></span>}
          {publishedAt && <span>Publié le <time dateTime={publishedAt}>{formatDate(publishedAt)}</time></span>}
          {updated && <span>Mis à jour le <time dateTime={updated}>{formatDate(updated)}</time></span>}
          {minutes && <span>{minutes} min de lecture</span>}
        </p>
      )}
      {excerpt && <p className="mt-4 text-base text-muted-foreground sm:text-lg">{excerpt}</p>}

      {safeCover && (
        <figure className="mt-6 overflow-hidden rounded-lg border bg-secondary">
          <img src={safeCover} alt={coverImageAlt || title} width={1600} height={900} {...(coverSmallUrl ? { srcSet: `${coverSmallUrl} 800w, ${safeCover} 1600w`, sizes: "(min-width: 48rem) 44rem, 100vw" } : {})} fetchPriority="high" className="aspect-[16/9] h-auto w-full object-cover" />
          {(coverCaption || coverCredit) && (
            <figcaption className="px-3 py-2 text-xs text-muted-foreground">
              {coverCaption} {coverCredit && (coverSourceUrl && isSafeImageUrl(coverSourceUrl) ? <a href={coverSourceUrl} target="_blank" rel="noreferrer" className="underline">Image : {coverCredit}</a> : <>Image : {coverCredit}</>)}
            </figcaption>
          )}
        </figure>
      )}

      {keyFacts.length > 0 && (
        <section className="mt-8 rounded-lg bg-secondary p-5" aria-label="Faits clés">
          <h2 className="text-lg font-bold">Faits clés</h2>
          <ul className="mt-3 space-y-3">
            {keyFacts.map((f, i) => (
              <li key={i} className="grid gap-1.5 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-3">
                <span><Pill tone={FACT_STATUS[f.status].tone}>{FACT_STATUS[f.status].label}</Pill></span>
                <span>{f.text}{count > 0 && f.sources.length > 0 && <Refs list={f.sources.filter((n) => n <= count)} />}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8 space-y-4 text-base leading-relaxed sm:text-lg">
        {blocks.map((b, i) => {
          if (b.type === "h2") return <h2 key={i} className="pt-4 text-2xl font-bold text-foreground">{inline(b.text, count)}</h2>;
          if (b.type === "h3") return <h3 key={i} className="pt-2 text-xl font-bold text-foreground">{inline(b.text, count)}</h3>;
          if ("items" in b) {
            const List = b.type;
            return (
              <List key={i} className={`${b.type === "ol" ? "list-decimal" : "list-disc"} space-y-1.5 pl-6`}>
                {b.items.map((item, j) => <li key={j}>{inline(item, count)}</li>)}
              </List>
            );
          }
          return <p key={i} className="whitespace-pre-line">{inline(b.text, count)}</p>;
        })}
      </div>

      {timeline.length > 0 && (
        <section className="mt-10 border-t pt-8" aria-label="Chronologie">
          <h2 className="text-2xl font-bold">Chronologie</h2>
          <ol className="mt-4 space-y-4 border-l-2 border-primary pl-5">
            {timeline.map((t, i) => (
              <li key={i}><p className="text-sm font-bold text-primary">{t.date}</p><p>{t.text}{count > 0 && t.sources.length > 0 && <Refs list={t.sources.filter((n) => n <= count)} />}</p></li>
            ))}
          </ol>
        </section>
      )}

      {faq && faq.length > 0 && (
        <section className="mt-10 border-t pt-8" aria-label="Questions fréquentes">
          <h2 className="text-2xl font-bold">Questions fréquentes</h2>
          <dl className="mt-4 space-y-4">
            {faq.map((item, i) => (
              <div key={i} className="rounded-lg border bg-secondary/40 p-4">
                <dt className="font-bold text-foreground">{item.question}</dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground sm:text-base">{item.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {count > 0 && (
        <section className="mt-10 border-t pt-8" aria-label="Sources">
          <h2 className="text-2xl font-bold">Sources</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-6">
            {sources.map((s, i) => (
              <li key={`${s.url}-${i}`} id={`source-${i + 1}`} className="scroll-mt-6 break-words target:bg-accent">
                <a href={s.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">{s.title}</a>
                <span className="block text-sm text-muted-foreground">
                  {[s.domain, s.author, s.publishedAt ? formatDate(s.publishedAt) : "date non indiquée", s.official ? "source officielle" : ""].filter(Boolean).join(" · ")}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {safeLinks.length > 0 && (
        <section className="mt-10 border-t pt-6" aria-label="Ressources liées sur DigitalMarket">
          <h2 className="text-lg font-bold">Pour aller plus loin sur DigitalMarket</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {safeLinks.map((l, i) => (
              <li key={i}>
                {preview ? (
                  <span className="inline-flex rounded-md border bg-secondary px-3 py-1.5 text-sm font-medium text-primary">
                    {l.label} ({l.path})
                  </span>
                ) : (
                  <Link to={l.path as "/"} className="inline-flex rounded-md border bg-secondary px-3 py-1.5 text-sm font-medium text-primary hover:bg-accent">
                    {l.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
