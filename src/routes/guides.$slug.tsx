import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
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
  errorComponent: RouteError,
  notFoundComponent: () => (
    <div className="shell py-16">
      <Empty title="Ce guide n’existe pas">
        <Button asChild className="mt-3">
          <Link to="/guides">Voir les guides</Link>
        </Button>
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
      </div>
    </article>
  );
}
