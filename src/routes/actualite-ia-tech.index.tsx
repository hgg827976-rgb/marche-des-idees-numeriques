import { createFileRoute } from "@tanstack/react-router";
import { NewsBrowser } from "@/components/site/news-list";
import { PageTitle, RouteError } from "@/components/site/ui";
import { NEWS_NAME, NEWS_PATH } from "@/lib/articles";
import { cleanNewsFilters, newsSearchSchema } from "@/lib/filters";
import { newsQuery, topicsQuery } from "@/lib/queries";
import { breadcrumbs, staticHead } from "@/lib/seo";

export const Route = createFileRoute("/actualite-ia-tech/")({
  validateSearch: newsSearchSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const [news] = await Promise.all([context.queryClient.ensureQueryData(newsQuery(cleanNewsFilters(deps))), context.queryClient.ensureQueryData(topicsQuery)]);
    return { empty: news.total === 0 };
  },
  head: ({ matches, loaderData }) => staticHead(NEWS_PATH, { matches, noindex: loaderData?.empty ?? true, jsonLd: [breadcrumbs([NEWS_NAME, NEWS_PATH])] }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: News,
});

function News() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="shell py-10 md:py-14">
      <PageTitle title={NEWS_NAME} intro="Intelligence artificielle, applications, sécurité et high-tech : des informations datées, avec leurs sources." />
      <div className="mt-8"><NewsBrowser filters={cleanNewsFilters(search)} onChange={(f) => void navigate({ to: ".", search: f, resetScroll: false })} /></div>
    </div>
  );
}
