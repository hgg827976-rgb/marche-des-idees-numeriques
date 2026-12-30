import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Empty, PageTitle, RouteError } from "@/components/site/ui";
import { formatDate } from "@/lib/format";
import { guidesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(guidesQuery),
  head: ({ loaderData }) => pageHead("Guides pratiques sur les outils numériques", "Conseils en français pour choisir et utiliser des ebooks, templates, prompts IA, tableurs et autres produits numériques.", { path: "/guides", noindex: !loaderData?.length }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Guides,
});
function Guides() {
  const { data } = useSuspenseQuery(guidesQuery);
  return (
    <div className="shell max-w-4xl py-10 md:py-14">
      <PageTitle title="Guides" intro="Des conseils pour choisir et utiliser vos outils numériques." />
      <div className="mt-8">
        {data.length === 0 ? (
          <Empty title="Aucun guide publié pour le moment">Les premiers articles apparaîtront ici.<div className="mt-4"><Button asChild variant="outline"><Link to="/catalogue">Voir le catalogue</Link></Button></div></Empty>
        ) : (
          <ul className="divide-y border-y">
            {data.map((g) => (
              <li key={g.slug} className="py-6">
                <p className="text-sm text-muted-foreground">{formatDate(g.published_at)}</p>
                <h2 className="mt-1 text-2xl font-bold"><Link to="/guides/$slug" params={{ slug: g.slug }} className="hover:text-primary">{g.title}</Link></h2>
                <p className="mt-2 text-muted-foreground">{g.excerpt}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
