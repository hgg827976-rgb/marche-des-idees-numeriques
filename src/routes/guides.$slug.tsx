import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, BookOpenText } from "lucide-react";
import { Empty, RouteError } from "@/components/site/ui";
import { formatDate } from "@/lib/format";
import { guideQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/guides/$slug")({
  loader: async ({ context, params }) => {
    const g = await context.queryClient.ensureQueryData(guideQuery(params.slug));
    if (!g) throw notFound();
    return g;
  },
  head: ({ loaderData: g }) =>
    g
      ? pageHead(g.title, g.excerpt || g.title)
      : pageHead("Guide introuvable", "Ce guide n’existe pas.", { noindex: true }),
  errorComponent: RouteError,
  notFoundComponent: () => (
    <div className="shell py-16">
      <Empty title="Ce guide n’existe pas">
        <Link
          to="/guides"
          className="mt-4 inline-flex items-center gap-2 font-semibold text-primary hover:underline"
        >
          Voir les guides <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </Empty>
    </div>
  ),
  component: Guide,
});
function Guide() {
  const g = Route.useLoaderData();
  return (
    <article className="shell py-10 md:py-16">
      <div className="mx-auto max-w-3xl">
        <Link
          to="/guides"
          className="inline-flex items-center gap-2 rounded-md text-sm font-semibold text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Tous les guides
        </Link>
        <header className="mt-6 border-b pb-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">
            <BookOpenText className="size-3.5" aria-hidden="true" /> Guide pratique
          </span>
          <h1 className="mt-4 text-3xl font-extrabold leading-tight sm:text-5xl">{g.title}</h1>
          {g.excerpt && (
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{g.excerpt}</p>
          )}
          {g.published_at && (
            <time className="mt-5 block text-sm text-muted-foreground" dateTime={g.published_at}>
              Publié le {formatDate(g.published_at)}
            </time>
          )}
        </header>
        <div className="mx-auto mt-8 max-w-[68ch] whitespace-pre-line text-base leading-8 text-foreground/90 sm:text-lg sm:leading-9">
          {g.body}
        </div>
        <footer className="mt-12 flex flex-col gap-4 rounded-2xl border bg-secondary/60 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="font-bold">Vous cherchez une ressource à appliquer ?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Parcourez les produits numériques disponibles.
            </p>
          </div>
          <Link
            to="/catalogue"
            className="inline-flex shrink-0 items-center gap-2 font-semibold text-primary hover:underline"
          >
            Voir le catalogue <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </footer>
      </div>
    </article>
  );
}
