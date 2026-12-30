import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { CatalogView } from "@/components/site/catalog-view";
import { Button } from "@/components/ui/button";
import { Empty, PageTitle, RouteError } from "@/components/site/ui";
import { categoriesQuery, formatsQuery, productsQuery } from "@/lib/queries";
import { cleanFilters, filtersSchema } from "@/lib/filters";
import { breadcrumbs, pageHead } from "@/lib/seo";

export const Route = createFileRoute("/categories/$slug")({
  validateSearch: filtersSchema,
  loaderDeps: ({ search }) => search,
  loader: async ({ context, params, deps }) => {
    const cats = await context.queryClient.ensureQueryData(categoriesQuery);
    const category = cats.find((c) => c.slug === params.slug);
    if (!category) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(formatsQuery),
      context.queryClient.ensureQueryData(productsQuery({ ...cleanFilters(deps), category: params.slug })),
    ]);
    return category;
  },
  head: ({ matches, loaderData }) =>
    loaderData
      ? pageHead(`${loaderData.name} en français`, `${loaderData.name} sur DigitalMarket. ${loaderData.description}`, {
          matches,
          path: `/categories/${loaderData.slug}`,
          jsonLd: [breadcrumbs(["Catégories", "/categories"], [loaderData.name, `/categories/${loaderData.slug}`])],
        })
      : pageHead("Catégorie introuvable", "Cette catégorie n’existe pas.", { noindex: true }),
  errorComponent: RouteError,
  notFoundComponent: () => (
    <div className="shell py-16">
      <Empty title="Cette catégorie n’existe pas">
        <Button asChild className="mt-3"><Link to="/categories">Voir les catégories</Link></Button>
      </Empty>
    </div>
  ),
  component: Category,
});

function Category() {
  const category = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="shell py-10 md:py-14">
      <Link to="/categories" className="text-sm font-medium text-primary hover:underline">Toutes les catégories</Link>
      <div className="mt-3"><PageTitle title={category.name} intro={category.description} /></div>
      <div className="mt-8">
        <CatalogView
          fixedCategory={category.slug}
          filters={cleanFilters(search)}
          onChange={(f) => void navigate({ to: ".", search: f, resetScroll: false })}
        />
      </div>
    </div>
  );
}
