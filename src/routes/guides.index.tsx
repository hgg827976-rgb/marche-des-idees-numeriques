import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpenText } from "lucide-react";
import { Empty, PageTitle, RouteError } from "@/components/site/ui";
import { formatDate } from "@/lib/format";
import { guidesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(guidesQuery),
  head: ({ loaderData }) =>
    pageHead("Guides", "Conseils pour choisir et utiliser des produits numériques.", {
      noindex: !loaderData?.length,
    }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Guides,
});
function Guides() {
  const { data } = useSuspenseQuery(guidesQuery);
  return (
    <div className="shell py-10 md:py-14">
      <div className="mx-auto max-w-4xl">
        <PageTitle
          title="Guides"
          intro="Des conseils pratiques pour choisir et utiliser vos outils numériques."
        />
      </div>
      <div className="mx-auto mt-8 max-w-5xl">
        {data.length === 0 ? (
          <Empty title="Aucun guide publié pour le moment">
            Les premiers articles apparaîtront ici.
            <Link
              to="/catalogue"
              className="mt-4 inline-flex items-center gap-2 font-semibold text-primary hover:underline"
            >
              Voir le catalogue <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Empty>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {data.map((g) => (
              <li key={g.slug}>
                <article className="group relative flex h-full flex-col rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md sm:p-6">
                  <span className="grid size-11 place-items-center rounded-xl bg-accent text-primary">
                    <BookOpenText className="size-5" aria-hidden="true" />
                  </span>
                  {g.published_at && (
                    <time
                      className="mt-5 text-xs font-medium text-muted-foreground"
                      dateTime={g.published_at}
                    >
                      {formatDate(g.published_at)}
                    </time>
                  )}
                  <h2 className="mt-2 text-xl font-bold leading-snug sm:text-2xl">
                    <Link
                      to="/guides/$slug"
                      params={{ slug: g.slug }}
                      className="after:absolute after:inset-0 after:rounded-2xl group-hover:text-primary focus-visible:outline-hidden focus-visible:after:ring-3 focus-visible:after:ring-ring"
                    >
                      {g.title}
                    </Link>
                  </h2>
                  <p className="mt-3 flex-1 leading-relaxed text-muted-foreground">{g.excerpt}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary">
                    Lire le guide{" "}
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
