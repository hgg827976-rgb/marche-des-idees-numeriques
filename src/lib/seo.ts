/** Adresse publique du site, fixe : une adresse d'aperçu ne doit jamais devenir l'adresse officielle d'une page. */
export const SITE_URL = "https://digital-market-ia.lovable.app";
export const siteUrl = (path: string) => (path === "/" ? `${SITE_URL}/` : SITE_URL + path);

/** Fil d'Ariane lisible par les moteurs de recherche, accueil compris. */
export function breadcrumbs(...items: [name: string, path: string][]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: ([["Accueil", "/"], ...items] as [string, string][]).map(([name, path], i) => ({
      "@type": "ListItem",
      position: i + 1,
      name,
      item: siteUrl(path),
    })),
  };
}

export function pageHead(
  title: string,
  description: string,
  opts: {
    noindex?: boolean;
    ogType?: "website" | "article";
    /** Chemin de la page, sans filtres : donne l’adresse officielle (canonical et og:url). */
    path?: string;
    image?: string;
    jsonLd?: Record<string, unknown>[];
  } = {},
) {
  // Au-delà de 60 caractères, Google coupe : le titre utile passe avant le nom du site.
  const full = title.includes("DigitalMarket") || title.length > 45 ? title : `${title} | DigitalMarket`;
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
      ...(opts.path ? [{ property: "og:url", content: siteUrl(opts.path) }] : []),
      ...(opts.noindex ? [{ name: "robots", content: "noindex, follow" }] : []),
    ],
    ...(opts.path ? { links: [{ rel: "canonical", href: siteUrl(opts.path) }] } : {}),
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
