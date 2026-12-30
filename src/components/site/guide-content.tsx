import { Link } from "@tanstack/react-router";
import { type FaqItem, type InternalLinkItem, isInternalPath } from "@/lib/ai-studio.types";
import { formatDate } from "@/lib/format";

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
const inline = (text: string) =>
  text.split(/\*\*([^*\n]+)\*\*/g).map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));

export function isSafeImageUrl(url: string): boolean {
  return /^https:\/\/[^\s]+$/i.test(url.trim());
}

export function GuideArticleView({
  title,
  excerpt,
  body,
  publishedAt,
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
  coverImageUrl?: string;
  coverImageAlt?: string;
  faq?: FaqItem[];
  internalLinks?: InternalLinkItem[];
  preview?: boolean;
}) {
  const blocks = parseBody(body);
  const safeCover = coverImageUrl && isSafeImageUrl(coverImageUrl) ? coverImageUrl.trim() : "";
  const safeLinks = (internalLinks ?? []).filter((l) => isInternalPath(l.path));

  return (
    <article className="min-w-0">
      <h1 className={preview ? "text-2xl font-extrabold sm:text-3xl" : "mt-3 text-3xl font-extrabold sm:text-5xl"}>
        {title || "Sans titre"}
      </h1>
      {publishedAt && <p className="mt-3 text-sm text-muted-foreground">{formatDate(publishedAt)}</p>}
      {excerpt && <p className="mt-4 text-base text-muted-foreground sm:text-lg">{excerpt}</p>}

      {safeCover && (
        <figure className="mt-6 overflow-hidden rounded-lg border bg-secondary">
          <img src={safeCover} alt={coverImageAlt || title} className="aspect-[16/9] w-full object-cover" loading="lazy" />
          {coverImageAlt && <figcaption className="px-3 py-2 text-xs text-muted-foreground">{coverImageAlt}</figcaption>}
        </figure>
      )}

      <div className="mt-8 space-y-4 text-base leading-relaxed sm:text-lg">
        {blocks.map((b, i) => {
          if (b.type === "h2") return <h2 key={i} className="pt-4 text-2xl font-bold text-foreground">{inline(b.text)}</h2>;
          if (b.type === "h3") return <h3 key={i} className="pt-2 text-xl font-bold text-foreground">{inline(b.text)}</h3>;
          if ("items" in b) {
            const List = b.type;
            return (
              <List key={i} className={`${b.type === "ol" ? "list-decimal" : "list-disc"} space-y-1.5 pl-6`}>
                {b.items.map((item, j) => <li key={j}>{inline(item)}</li>)}
              </List>
            );
          }
          return <p key={i} className="whitespace-pre-line">{inline(b.text)}</p>;
        })}
      </div>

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
