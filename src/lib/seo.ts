export function pageHead(
  title: string,
  description: string,
  opts: {
    noindex?: boolean;
    ogType?: "website" | "article";
    canonical?: string;
    image?: string;
    jsonLd?: Record<string, unknown>[];
  } = {},
) {
  const full = title.includes("DigitalMarket") ? title : `${title} | DigitalMarket`;
  const safeImage = opts.image && /^https:\/\/[^\s]+$/i.test(opts.image) ? opts.image : null;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: opts.ogType ?? "website" },
      { name: "twitter:card", content: "summary_large_image" },
      ...(safeImage
        ? [
            { property: "og:image", content: safeImage },
            { name: "twitter:image", content: safeImage },
          ]
        : []),
      ...(opts.noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
    ],
    ...(opts.canonical ? { links: [{ rel: "canonical", href: opts.canonical }] } : {}),
    ...(opts.jsonLd && opts.jsonLd.length > 0
      ? {
          scripts: opts.jsonLd.map((obj) => ({
            type: "application/ld+json",
            // « < » échappé : un texte d'article ne peut pas refermer la balise script.
            children: JSON.stringify(obj).replace(/</g, "\\u003c"),
          })),
        }
      : {}),
  };
}
