import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { getProductsByIds } from "@/lib/catalog.functions";
import type { ProductCard } from "@/lib/catalog.functions";
import { readRecentProductIds, clearRecentProducts } from "@/lib/recent-products";
import { ProductGrid } from "./product-card";
import { LoadError, Loading } from "./ui";

export function RecentlyViewed({ excludeId }: { excludeId?: string }) {
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => setIds(readRecentProductIds()), []);

  const query = useQuery({
    queryKey: ["public", "recent-products", ids],
    queryFn: () => getProductsByIds({ data: { ids } }),
    enabled: ids.length > 0,
  });

  if (ids.length === 0) return null;

  const byId = new Map((query.data ?? []).map((product) => [product.id, product]));
  const products = ids
    .map((id) => byId.get(id))
    .filter((product): product is ProductCard => product !== undefined && product.id !== excludeId);

  return (
    <section className="shell py-12 md:py-16" aria-labelledby="recently-viewed-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="recently-viewed-title" className="text-2xl font-extrabold sm:text-3xl">
            Récemment consultés
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Historique conservé uniquement sur cet appareil.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            clearRecentProducts();
            setIds([]);
          }}
        >
          Effacer l’historique
        </Button>
      </div>
      <div className="mt-6">
        {query.isError ? (
          <LoadError onRetry={() => void query.refetch()} />
        ) : query.isPending ? (
          <Loading />
        ) : products.length > 0 ? (
          <ProductGrid products={products} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Aucun produit consulté n’est encore disponible.
          </p>
        )}
      </div>
    </section>
  );
}
