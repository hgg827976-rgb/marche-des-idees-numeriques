import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCart } from "@/lib/cart";
import { getProductsByIds } from "@/lib/catalog.functions";

export function useCartProducts() {
  const ids = useCart();
  const fetchProducts = useServerFn(getProductsByIds);
  const query = useQuery({
    queryKey: ["cart-products", ids],
    queryFn: () => fetchProducts({ data: { ids } }),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
  });
  const products = ids.flatMap((id) => query.data?.find((p) => p.id === id) ?? []);
  const missing =
    query.data && !query.isPlaceholderData ? ids.filter((id) => !query.data.some((p) => p.id === id)) : [];
  return { ids, query, products, missing, totalCents: products.reduce((s, p) => s + p.priceCents, 0) };
}
