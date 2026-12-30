import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ProductCover } from "@/components/site/product-cover";
import { PageTitle, RouteError } from "@/components/site/ui";
import { TopicLinks } from "@/components/site/news-list";
import { NEWS_NAME, NEWS_PATH } from "@/lib/articles";
import { categoriesQuery, topicsQuery } from "@/lib/queries";
import { staticHead } from "@/lib/seo";

const EXT: Record<string, string> = { "ebooks-guides": "PDF", "prompts-ia": "TXT", templates: "DOCX", formations: "MP4", "fichiers-excel": "XLSX", "ressources-marketing": "ZIP" };

export const Route = createFileRoute("/categories/")({
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(categoriesQuery), context.queryClient.ensureQueryData(topicsQuery)]),
  head: ({ matches }) => staticHead("/categories", { matches }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Categories,
});

function Categories() {
  const { data } = useSuspenseQuery(categoriesQuery);
  const { data: topics } = useSuspenseQuery(topicsQuery);
  return (
    <div className="shell py-10 md:py-14">
      <PageTitle title="Catégories" />
      <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((c) => (
          <Link key={c.id} to="/categories/$slug" params={{ slug: c.slug }} className="group rounded-lg focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
            <ProductCover format={EXT[c.slug] ?? "ZIP"} category={c.slug} isDemo={false} className="aspect-[2/1]" />
            <h2 className="mt-4 text-xl font-bold group-hover:text-primary">{c.name}</h2>
            <p className="mt-1 text-muted-foreground">{c.description}</p>
          </Link>
        ))}
      </div>
      <section className="mt-14 border-t pt-10">
        <h2 className="text-2xl font-extrabold"><Link to={NEWS_PATH} className="hover:text-primary">{NEWS_NAME}</Link></h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">Nos articles d’actualité, rangés par thème.</p>
        <TopicLinks topics={topics} className="mt-5" />
      </section>
    </div>
  );
}
