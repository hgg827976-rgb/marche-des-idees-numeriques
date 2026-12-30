import { NEWS_NAME, NEWS_PATH, articlePath, topicPath } from "./articles";
import type { PublicArticle } from "./news.functions";
import { type HeadOptions, breadcrumbs, pageHead, siteUrl } from "./seo";

const ORG = { "@type": "Organization", name: "DigitalMarket", url: siteUrl("/") };

/** Métadonnées d'un guide ou d'une actualité : uniquement ce que l'article contient réellement. */
export function articleHead(a: PublicArticle, section: "guide" | "actualite", matches: HeadOptions["matches"]) {
  const path = articlePath(section, a.slug);
  const news = section === "actualite";
  const description = a.metaDescription || a.excerpt || a.title;
  const image = a.cover ? (a.cover.src.startsWith("/") ? siteUrl(a.cover.src) : a.cover.src) : "";
  const jsonLd: Record<string, unknown>[] = [
    {
      "@context": "https://schema.org",
      "@type": news ? "NewsArticle" : "Article",
      headline: a.title,
      description,
      datePublished: a.publishedAt,
      dateModified: a.updatedAt > (a.publishedAt ?? "") ? a.updatedAt : a.publishedAt,
      inLanguage: "fr",
      mainEntityOfPage: siteUrl(path),
      ...(image ? { image } : {}),
      ...(a.topic ? { articleSection: a.topic.name } : {}),
      author: a.authorName && !/digitalmarket/i.test(a.authorName) ? { "@type": "Person", name: a.authorName } : ORG,
      publisher: { ...ORG, logo: { "@type": "ImageObject", url: siteUrl("/favicon.svg") } },
      ...(a.sources.length ? { citation: a.sources.map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url })) } : {}),
    },
    news
      ? breadcrumbs([NEWS_NAME, NEWS_PATH], ...(a.topic ? ([[a.topic.name, topicPath(a.topic.slug)]] as [string, string][]) : []), [a.title, path])
      : breadcrumbs(["Guides", "/guides"], [a.title, path]),
  ];
  if (a.faq.length > 0)
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: a.faq.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
    });
  const head = pageHead(a.metaTitle || a.title, description, { ogType: "article", path, noindex: a.noindex, jsonLd, matches: matches ?? [], ...(image ? { image } : {}) });
  return {
    ...head,
    meta: [
      ...head.meta,
      ...(a.publishedAt ? [{ property: "article:published_time", content: a.publishedAt }] : []),
      { property: "article:modified_time", content: a.updatedAt },
      ...(image ? [{ property: "og:image:alt", content: a.coverAlt || a.title }] : []),
    ],
  };
}
