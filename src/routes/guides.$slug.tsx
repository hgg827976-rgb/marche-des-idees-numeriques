import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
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
  head: ({ loaderData: g }) => (g ? pageHead(g.title, g.excerpt || g.title) : pageHead("Guide introuvable", "Ce guide n’existe pas.", { noindex: true })),
  errorComponent: RouteError,
  notFoundComponent: () => <div className="shell py-16"><Empty title="Ce guide n’existe pas"><Button asChild className="mt-3"><Link to="/guides">Voir les guides</Link></Button></Empty></div>,
  component: Guide,
});
function Guide() {
  const g = Route.useLoaderData();
  return (
    <article className="shell max-w-3xl py-10 md:py-14">
      <Link to="/guides" className="text-sm font-medium text-primary hover:underline">Tous les guides</Link>
      <h1 className="mt-3 text-3xl font-extrabold sm:text-5xl">{g.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{formatDate(g.published_at)}</p>
      <div className="mt-8 whitespace-pre-line text-lg leading-relaxed">{g.body}</div>
    </article>
  );
}
