import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { CatalogView } from "@/components/site/catalog-view";
import { PageTitle, RouteError } from "@/components/site/ui";
import { categoriesQuery, formatsQuery, productsQuery } from "@/lib/queries";
import { filtersSchema, cleanFilters } from "@/lib/filters";
import { staticHead } from "@/lib/seo";

export const Route = createFileRoute("/catalogue")({
  validateSearch: filtersSchema.extend({ category: z.string().optional().catch(undefined) }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(formatsQuery),
      context.queryClient.ensureQueryData(productsQuery(cleanFilters(deps))),
    ]);
  },
  head: ({ matches }) => staticHead("/catalogue", { matches }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Catalogue,
});

function Catalogue() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <div className="shell py-10 md:py-14">
      <PageTitle title="Catalogue" intro="Les produits marqués « Démo » illustrent le futur catalogue et ne sont pas commercialisés." />
      <div className="mt-8">
        <CatalogView filters={cleanFilters(search)} onChange={(f) => void navigate({ to: ".", search: f, resetScroll: false })} />
      </div>
    </div>
  );
}
