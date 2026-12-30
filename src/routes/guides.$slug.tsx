import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { GuideArticleView } from "@/components/site/guide-content";
import { Empty, RouteError } from "@/components/site/ui";
import { guideQuery, guidesQuery } from "@/lib/queries";
import { articleHead } from "@/lib/article-head";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/$slug")({
  loader: async ({ context, params }) => {
    const g = await context.queryClient.ensureQueryData(guideQuery(params.slug));
    if (!g) throw notFound();
    const all = await context.queryClient.ensureQueryData(guidesQuery);
    return { ...g, others: all.filter((o) => o.slug !== g.slug).slice(0, 3) };
  },
  head: ({ matches, loaderData: g }) => (g ? articleHead(g, "guide", matches) : pageHead("Guide introuvable", "Ce guide n’existe pas.", { noindex: true })),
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
        publishedAt={g.publishedAt}
        updatedAt={g.updatedAt}
        authorName={g.authorName}
        minutes={g.minutes}
        coverImageUrl={g.cover?.src ?? ""}
        coverSmallUrl={g.cover?.small ?? null}
        coverImageAlt={g.coverAlt}
        coverCaption={g.coverCaption}
        coverCredit={g.coverCredit}
        coverSourceUrl={g.coverSourceUrl}
        sources={g.sources}
        keyFacts={g.keyFacts}
        timeline={g.timeline}
        faq={g.faq}
        internalLinks={g.internalLinks}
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
