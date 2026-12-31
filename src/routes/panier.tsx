import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductCover } from "@/components/site/product-cover";
import { Empty, Loading, LoadError, Notice, PageTitle } from "@/components/site/ui";
import { CartReminder } from "@/components/site/cart-reminder";
import { cart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { useCartProducts } from "@/hooks/use-cart-products";
import { meQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/panier")({
  head: () =>
    pageHead("Votre panier", "Vérifiez les produits numériques choisis avant de commander.", {
      noindex: true,
    }),
  component: CartPage,
});

function CartPage() {
  const { ids, query, products, missing, totalCents } = useCartProducts();
  const { data: me } = useQuery(meQuery);
  const demos = products.filter((p) => p.isDemo);
  return (
    <div className="shell max-w-5xl py-10 md:py-14">
      <PageTitle title="Votre panier" />
      <div className="mt-8">
        {ids.length === 0 ? (
          <>
            <Empty title="Votre panier est vide">
              <Button asChild className="mt-3">
                <Link to="/catalogue">Parcourir le catalogue</Link>
              </Button>
            </Empty>
            {me && <CartReminder userId={me.id} ids={ids} />}
          </>
        ) : query.isError ? (
          <LoadError onRetry={() => void query.refetch()} />
        ) : !query.data ? (
          <Loading />
        ) : (
          <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
            <div>
              {missing.length > 0 && (
                <Notice tone="warning">
                  {missing.length > 1
                    ? "Des produits de votre panier ne sont plus disponibles."
                    : "Un produit de votre panier n’est plus disponible."}{" "}
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => missing.forEach(cart.remove)}
                  >
                    Retirer du panier
                  </button>
                </Notice>
              )}
              {demos.length > 0 && (
                <Notice tone="warning">
                  Votre panier contient une démo non disponible à l’achat.{" "}
                  <button
                    type="button"
                    className="font-semibold underline"
                    onClick={() => demos.forEach((p) => cart.remove(p.id))}
                  >
                    Retirer du panier
                  </button>
                </Notice>
              )}
              <ul className="divide-y">
                {products.map((p) => (
                  <li
                    key={p.id}
                    className="grid grid-cols-[5rem_minmax(0,1fr)_auto] items-center gap-4 py-5"
                  >
                    <ProductCover format={p.format} category={p.categorySlug} isDemo={false} />
                    <div className="min-w-0">
                      <Link
                        to="/produit/$slug"
                        params={{ slug: p.slug }}
                        className="font-bold hover:text-primary"
                      >
                        {p.title}
                      </Link>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {p.format}
                        {p.isDemo ? " · Démo" : ""}
                      </p>
                      <p className="mt-1 font-semibold tabular-nums">{formatPrice(p.priceCents)}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Retirer ${p.title}`}
                      onClick={() => cart.remove(p.id)}
                    >
                      <Trash2 />
                    </Button>
                  </li>
                ))}
              </ul>
              {me && <CartReminder userId={me.id} ids={ids} />}
            </div>
            <aside className="h-fit rounded-lg bg-secondary p-6">
              <p className="flex justify-between text-lg font-bold">
                <span>Total</span>
                <span className="tabular-nums">{formatPrice(totalCents)}</span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Vous pourrez saisir un code promo à l’étape suivante.
              </p>
              {missing.length > 0 || demos.length > 0 || products.length === 0 ? (
                <Button size="lg" className="mt-5 w-full" disabled>
                  Passer commande
                </Button>
              ) : (
                <Button asChild size="lg" className="mt-5 w-full">
                  <Link to="/paiement">Passer commande</Link>
                </Button>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
