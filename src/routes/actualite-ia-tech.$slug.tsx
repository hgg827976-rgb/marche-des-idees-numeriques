import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { GuideArticleView } from "@/components/site/guide-content";
import { NewsGrid } from "@/components/site/news-list";
import { Button } from "@/components/ui/button";
import { Empty, RouteError } from "@/components/site/ui";
import { articleHead } from "@/lib/article-head";
import { NEWS_NAME } from "@/lib/articles";
import { newsArticleQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/actualite-ia-tech/$slug")({
  loader: async ({ context, params }) => {
    const a = await context.queryClient.ensureQueryData(newsArticleQuery(params.slug));
    if (!a) throw notFound();
    return a;
  },
  head: ({ matches, loaderData: a }) => (a ? articleHead(a, "actualite", matches) : pageHead("Article introuvable", "Cet article n’existe pas.", { noindex: true })),
  errorComponent: RouteError,
  notFoundComponent: () => <div className="shell py-16"><Empty title="Cet article n’existe pas"><Button asChild className="mt-3"><Link to="/actualite-ia-tech">Voir toute l’actualité</Link></Button></Empty></div>,
  component: ArticlePage,
});

function ArticlePage() {
  const a = Route.useLoaderData();
  return (
    <div className="shell py-10 md:py-14">
      <div className="mx-auto max-w-3xl">
        <nav aria-label="Fil d’Ariane" className="flex flex-wrap gap-x-2 text-sm font-medium text-muted-foreground">
          <Link to="/" className="hover:underline">Accueil</Link><span aria-hidden="true">/</span>
          <Link to="/actualite-ia-tech" className="text-primary hover:underline">{NEWS_NAME}</Link>
          {a.topic && <><span aria-hidden="true">/</span><Link to="/actualite-ia-tech/themes/$topic" params={{ topic: a.topic.slug }} className="text-primary hover:underline">{a.topic.name}</Link></>}
        </nav>
        <GuideArticleView title={a.title} excerpt={a.excerpt} body={a.body} publishedAt={a.publishedAt} updatedAt={a.updatedAt} authorName={a.authorName} minutes={a.minutes} coverImageUrl={a.cover?.src ?? ""} coverSmallUrl={a.cover?.small ?? null} coverImageAlt={a.coverAlt} coverCaption={a.coverCaption} coverCredit={a.coverCredit} coverSourceUrl={a.coverSourceUrl} sources={a.sources} keyFacts={a.keyFacts} timeline={a.timeline} faq={a.faq} internalLinks={a.internalLinks} />
      </div>
      {a.related.length > 0 && (
        <section className="mt-16 border-t pt-10">
          <h2 className="mb-6 text-2xl font-extrabold">Articles associés</h2>
          <NewsGrid items={a.related} level="h3" />
        </section>
      )}
    </div>
  );
}
