import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { NewsBrowser } from "@/components/site/news-list";
import { Button } from "@/components/ui/button";
import { Empty, PageTitle, RouteError } from "@/components/site/ui";
import { NEWS_NAME, NEWS_PATH, topicPath } from "@/lib/articles";
import { cleanNewsFilters, newsSearchSchema } from "@/lib/filters";
import { newsQuery, topicsQuery } from "@/lib/queries";
import { breadcrumbs, pageHead } from "@/lib/seo";

export const Route = createFileRoute("/actualite-ia-tech/themes/$topic")({
  validateSearch: newsSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    const topic = (await context.queryClient.ensureQueryData(topicsQuery)).find((t) => t.slug === params.topic);
    if (!topic) throw notFound();
    const news = await context.queryClient.ensureQueryData(newsQuery({ ...cleanNewsFilters(deps), topic: topic.slug }));
    return { ...topic, empty: news.total === 0 };
  },
  head: ({ matches, loaderData: t }) =>
    t
      ? pageHead(`${t.name} : actualité et nouveautés`, `${t.description} Articles datés et sourcés, en français.`, { matches, path: topicPath(t.slug), noindex: t.empty, jsonLd: [breadcrumbs([NEWS_NAME, NEWS_PATH], [t.name, topicPath(t.slug)])] })
      : pageHead("Thème introuvable", "Ce thème n’existe pas.", { noindex: true }),
  errorComponent: RouteError,
  notFoundComponent: () => <div className="shell py-16"><Empty title="Ce thème n’existe pas"><Button asChild className="mt-3"><Link to="/actualite-ia-tech">Voir toute l’actualité</Link></Button></Empty></div>,
  component: TopicPage,
});

function TopicPage() {
  const t = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="shell py-10 md:py-14">
      <Link to="/actualite-ia-tech" className="text-sm font-medium text-primary hover:underline">{NEWS_NAME}</Link>
      <div className="mt-3"><PageTitle title={t.name} intro={t.description} /></div>
      <div className="mt-8"><NewsBrowser topic={t.slug} filters={cleanNewsFilters(search)} onChange={(f) => void navigate({ to: ".", search: f, resetScroll: false })} /></div>
    </div>
  );
}
