import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, PageTitle, RouteError } from "@/components/site/ui";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { guidesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/actualites")({
  loader: ({ context }) => context.queryClient.ensureQueryData(guidesQuery),
  head: ({ loaderData }) =>
    pageHead("Actualités et guides", "Articles éditoriaux publiés par l’équipe DigitalMarket.", {
      noindex: !loaderData?.length,
    }),
  errorComponent: RouteError,
  component: News,
});

function News() {
  const { data } = useSuspenseQuery(guidesQuery);
  const [query, setQuery] = useState("");
  const articles = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("fr");
    return data.filter((article) =>
      `${article.title} ${article.excerpt ?? ""}`.toLocaleLowerCase("fr").includes(needle),
    );
  }, [data, query]);
  return (
    <div className="shell max-w-5xl py-10 md:py-14">
      <PageTitle
        title="Actualités et guides"
        intro="Les contenus affichés sont publiés par l’équipe. Aucune actualité externe n’est importée ou publiée automatiquement."
      />
      <label className="relative mt-7 block max-w-xl">
        <Search
          className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher dans les articles"
          className="pl-9"
          aria-label="Rechercher dans les actualités et les guides"
        />
      </label>
      <div className="mt-8">
        {data.length === 0 ? (
          <Empty title="Aucun article publié pour le moment">
            Les articles apparaîtront ici après vérification et publication par l’équipe.
            <div className="mt-4">
              <Button asChild variant="outline">
                <Link to="/centre-ia">Retourner au Centre IA</Link>
              </Button>
            </div>
          </Empty>
        ) : articles.length === 0 ? (
          <Empty title="Aucun article ne correspond à la recherche">
            Essayez un autre mot-clé.
          </Empty>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {articles.map((article) => (
              <li key={article.slug} className="rounded-2xl border bg-card p-6 shadow-sm">
                <p className="text-sm text-muted-foreground">{formatDate(article.published_at)}</p>
                <h2 className="mt-2 text-2xl font-bold">
                  <Link
                    to="/guides/$slug"
                    params={{ slug: article.slug }}
                    className="hover:text-primary"
                  >
                    {article.title}
                  </Link>
                </h2>
                <p className="mt-2 text-muted-foreground">{article.excerpt}</p>
                <Button asChild variant="link" className="mt-3 h-auto p-0">
                  <Link to="/guides/$slug" params={{ slug: article.slug }}>
                    Lire l’article <ArrowRight />
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
