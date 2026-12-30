import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ProductCover } from "@/components/site/product-cover";
import { PageTitle, RouteError } from "@/components/site/ui";
import { categoriesQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

const EXT: Record<string, string> = { "ebooks-guides": "PDF", "prompts-ia": "TXT", templates: "DOCX", formations: "MP4", "fichiers-excel": "XLSX", "ressources-marketing": "ZIP" };

export const Route = createFileRoute("/categories/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery),
  head: () => pageHead("Catégories de produits numériques", "Ebooks et guides, prompts IA, templates, formations, fichiers Excel et ressources marketing : choisissez votre type de produit.", { path: "/categories" }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Categories,
});

function Categories() {
  const { data } = useSuspenseQuery(categoriesQuery);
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
    </div>
  );
}
