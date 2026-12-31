import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import type { ReactNode } from "react";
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
  head: ({ loaderData: g }: { loaderData: unknown }) => {
    if (!g) return pageHead("Guide introuvable", "Ce guide n’existe pas.", { noindex: true });
    const guide = g as { title: string; excerpt: string; body: string };
    const image = /^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\n*/.exec(guide.body)?.[2];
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
  const cover = /^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\n*/.exec(g.body);
  const body = g.body.replace(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\n*/, "").trim();
  return (
    <article className="shell max-w-3xl py-10 md:py-14">
      <Link to="/guides" className="text-sm font-medium text-primary hover:underline">
        Tous les guides
      </Link>
      <h1 className="mt-3 text-3xl font-extrabold sm:text-5xl">{g.title}</h1>
      <p className="mt-3 text-sm text-muted-foreground">{formatDate(g.published_at)}</p>
      {cover && (
        <img
          src={cover[2]}
          alt={cover[1]}
          className="mt-8 aspect-[1200/630] w-full rounded-2xl object-cover shadow-sm"
        />
      )}
      <div className="mt-8 text-lg leading-relaxed">
        {body.split("\n").map((line, index) => {
          if (!line.trim()) return <div key={index} className="h-4" />;
          if (line.startsWith("## "))
            return (
              <h2 key={index} className="mb-3 mt-8 text-2xl font-extrabold">
                {renderInline(line.slice(3))}
              </h2>
            );
          if (line.startsWith("### "))
            return (
              <h3 key={index} className="mb-2 mt-6 text-xl font-bold">
                {renderInline(line.slice(4))}
              </h3>
            );
          if (line.startsWith("> "))
            return (
              <blockquote
                key={index}
                className="my-5 border-l-4 border-primary pl-5 text-muted-foreground"
              >
                {renderInline(line.slice(2))}
              </blockquote>
            );
          if (line.startsWith("- "))
            return (
              <p key={index} className="ml-5 list-item">
                {renderInline(line.slice(2))}
              </p>
            );
          const image = /^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/.exec(line);
          if (image)
            return (
              <img
                key={index}
                src={image[2]}
                alt={image[1]}
                className="my-6 max-h-[36rem] w-full rounded-xl object-cover"
              />
            );
          return (
            <p key={index} className="my-3">
              {renderInline(line)}
            </p>
          );
        })}
      </div>
    </article>
  );
}

function renderInline(text: string) {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    const value = match[0];
    if (value.startsWith("**")) nodes.push(<strong key={match.index}>{value.slice(2, -2)}</strong>);
    else if (value.startsWith("*")) nodes.push(<em key={match.index}>{value.slice(1, -1)}</em>);
    else
      nodes.push(
        <a
          key={match.index}
          href={match[3]}
          rel="noopener noreferrer"
          target="_blank"
          className="text-primary underline"
        >
          {match[2]}
        </a>,
      );
    cursor = pattern.lastIndex;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}
