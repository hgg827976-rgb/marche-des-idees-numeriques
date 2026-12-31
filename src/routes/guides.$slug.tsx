import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, BookOpenText } from "lucide-react";
import { Empty, RouteError } from "@/components/site/ui";
import { GuideContent } from "@/components/site/guide-content";
import { formatDate } from "@/lib/format";
import { guideQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";
import { splitGuideCover } from "@/lib/guide-cover";

export const Route = createFileRoute("/guides/$slug")({
  loader: async ({
    context,
    params,
  }: {
    context: { queryClient: QueryClient };
    params: { slug: string };
  }) => {
    const g = await context.queryClient.ensureQueryData(guideQuery(params.slug));
    if (!g) throw notFound();
    return g;
  },
  head: ({ loaderData: g }: { loaderData: unknown }) => {
    if (!g) return pageHead("Guide introuvable", "Ce guide n’existe pas.", { noindex: true });
    const guide = g as { title: string; excerpt: string; body: string };
    const image = splitGuideCover(guide.body).cover?.url;
    const head = pageHead(guide.title, guide.excerpt || guide.title);
    return image
      ? {
          ...head,
          meta: [
            ...head.meta,
            { property: "og:image", content: image },
            { name: "twitter:image", content: image },
          ],
        }
      : head;
  },
  head: ({ loaderData: g }) =>
    g
      ? pageHead(g.title, g.excerpt || g.title)
      : pageHead("Guide introuvable", "Ce guide n’existe pas.", { noindex: true }),
  errorComponent: RouteError,
  notFoundComponent: () => (
    <div className="shell py-16">
      <Empty title="Ce guide n’existe pas">
        <Button asChild className="mt-3">
          <Link to="/guides">Voir les guides</Link>
        </Button>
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
  const g = Route.useLoaderData() as {
    title: string;
    excerpt: string;
    body: string;
    published_at: string | null;
  };
  const { cover, body } = splitGuideCover(g.body);
  return (
    <article className="shell max-w-3xl py-10 md:py-14">
      <Link to="/guides" className="text-sm font-medium text-primary hover:underline">
        Tous les guides
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold sm:text-5xl">{g.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{formatDate(g.published_at)}</p>
      {cover && (
        <img
          src={cover.url}
          alt={cover.alt}
          className="mt-8 aspect-[1200/630] w-full rounded-2xl object-cover shadow-sm"
        />
      )}
      <div className="mt-8">
        <GuideContent body={body} />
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
