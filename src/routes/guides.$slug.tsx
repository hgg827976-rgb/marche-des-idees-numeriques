import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GuideArticleView } from "@/components/site/guide-content";
import { Empty, RouteError } from "@/components/site/ui";
import { guideQuery, guidesQuery } from "@/lib/queries";
import { breadcrumbs, pageHead, siteUrl } from "@/lib/seo";

export const Route = createFileRoute("/guides/$slug")({
  loader: async ({ context, params }) => {
    const g = await context.queryClient.ensureQueryData(guideQuery(params.slug));
    if (!g) throw notFound();
    const all = await context.queryClient.ensureQueryData(guidesQuery);
    return { ...g, others: all.filter((o) => o.slug !== g.slug).slice(0, 3) };
  },
  head: ({ loaderData: g }) => {
    if (!g) return pageHead("Guide introuvable", "Ce guide n’existe pas.", { noindex: true });
    const path = `/guides/${g.slug}`;
    const title = g.meta_title || g.title;
    const description = g.meta_description || g.excerpt || g.title;
    const jsonLd: Record<string, unknown>[] = [
      {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: g.title,
        description,
        datePublished: g.published_at,
        dateModified: g.updated_at,
        inLanguage: "fr",
        mainEntityOfPage: siteUrl(path),
        ...(g.cover_image_url ? { image: g.cover_image_url } : {}),
        author: { "@type": "Organization", name: "DigitalMarket", url: siteUrl("/") },
        publisher: { "@type": "Organization", name: "DigitalMarket", url: siteUrl("/") },
      },
      breadcrumbs(["Guides", "/guides"], [g.title, path]),
    ];
    if (g.faq.length > 0) {
      jsonLd.push({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: g.faq.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      });
    }
    return pageHead(title, description, {
      ogType: "article",
      path,
      ...(g.cover_image_url ? { image: g.cover_image_url } : {}),
      jsonLd,
    });
  },
  errorComponent: RouteError,
  notFoundComponent: () => <div className="shell py-16"><Empty title="Ce guide n’existe pas"><Button asChild className="mt-3"><Link to="/guides">Voir les guides</Link></Button></Empty></div>,
  component: Guide,
});
function Guide() {
  const g = Route.useLoaderData();
  return (
    <div className="shell max-w-3xl py-10 md:py-14">
      <Link to="/guides" className="text-sm font-medium text-primary hover:underline">Tous les guides</Link>
      <GuideArticleView
        title={g.title}
        excerpt={g.excerpt}
        body={g.body}
        publishedAt={g.published_at}
        coverImageUrl={g.cover_image_url}
        coverImageAlt={g.cover_image_alt}
        faq={g.faq}
        internalLinks={g.internal_links}
      />
      {g.others.length > 0 && (
        <section className="mt-14 border-t pt-8">
          <h2 className="text-2xl font-extrabold">À lire aussi</h2>
          <ul className="mt-4 divide-y">
            {g.others.map((o) => (
              <li key={o.slug} className="py-4">
                <Link to="/guides/$slug" params={{ slug: o.slug }} className="text-lg font-bold hover:text-primary">{o.title}</Link>
                <p className="mt-1 text-muted-foreground">{o.excerpt}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
