import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProductCover } from "@/components/site/product-cover";
import { ProductGrid } from "@/components/site/product-card";
import { Empty, Notice, RouteError } from "@/components/site/ui";
import { cart, useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/format";
import { productQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/produit/$slug")({
  loader: async ({ context, params }) => {
    const p = await context.queryClient.ensureQueryData(productQuery(params.slug));
    if (!p) throw notFound();
    return p;
  },
  head: ({ loaderData: p }) => {
    if (!p)
      return pageHead("Produit introuvable", "Ce produit n’est pas disponible.", { noindex: true });
    // Les démos ne sont ni indexées ni déclarées comme produits réels aux moteurs de recherche.
    const base = pageHead(p.title, p.shortDescription, { noindex: p.isDemo });
    if (p.isDemo || !p.purchasable) return base;
    return {
      ...base,
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Product",
            name: p.title,
            description: p.shortDescription,
            category: p.categoryName,
            offers: {
              "@type": "Offer",
              price: (p.priceCents / 100).toFixed(2),
              priceCurrency: "EUR",
            },
          }).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
  errorComponent: RouteError,
  notFoundComponent: () => (
    <div className="shell py-16">
      <Empty title="Ce produit n’est pas disponible">
        <Button asChild className="mt-3">
          <Link to="/catalogue">Voir le catalogue</Link>
        </Button>
      </Empty>
    </div>
  ),
  component: Product,
});

function Product() {
  const { slug } = Route.useParams();
  const { data: p } = useSuspenseQuery(productQuery(slug));
  const inCart = useCart();
  if (!p) return null;
  const has = inCart.includes(p.id);
  return (
    <div className="shell py-8 md:py-12">
      <nav aria-label="Fil d’Ariane" className="text-sm text-muted-foreground">
        <Link to="/catalogue" className="hover:underline">
          Catalogue
        </Link>
        <span aria-hidden="true"> / </span>
        <Link to="/categories/$slug" params={{ slug: p.categorySlug }} className="hover:underline">
          {p.categoryName}
        </Link>
      </nav>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div>
          <ProductCover format={p.format} category={p.categorySlug} isDemo={p.isDemo} />
          <p className="mt-2 text-xs text-muted-foreground">Visuel provisoire</p>
        </div>
        <div>
          <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{p.title}</h1>
          <p className="mt-4 text-lg text-muted-foreground">{p.shortDescription}</p>
          <p className="mt-6 text-3xl font-extrabold tabular-nums">{formatPrice(p.priceCents)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Traitement de la TVA à confirmer selon votre pays.
          </p>
          {p.isDemo && (
            <div className="mt-6">
              <Notice tone="warning">
                <strong>Démo — non disponible à l’achat.</strong> Cette fiche est un exemple. Aucun
                fichier n’y est associé et elle sera remplacée avant l’ouverture des ventes.
              </Notice>
            </div>
          )}
          <div className="mt-6">
            {!p.purchasable ? (
              <Button size="lg" className="w-full" disabled>
                {p.isDemo ? "Non disponible à l’achat" : "Bientôt en vente"}
              </Button>
            ) : has ? (
              <Button asChild size="lg" className="w-full">
                <Link to="/panier">
                  <Check /> Voir mon panier
                </Link>
              </Button>
            ) : (
              <Button
                size="lg"
                className="w-full"
                onClick={() => {
                  cart.add(p.id);
                  toast.success("Ajouté au panier");
                }}
              >
                {p.isDemo ? "Tester la commande (administrateur)" : "Ajouter au panier"}
              </Button>
            )}
          </div>
          <dl className="mt-8 divide-y border-y text-sm">
            {[
              ["Format", p.format],
              ["Catégorie", p.categoryName],
              ["Proposé par", p.sellerName ?? "DigitalMarket"],
              ["Livraison", "Bibliothèque en ligne, après paiement confirmé"],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-[8rem_1fr] gap-4 py-3">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className="mt-14 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <section>
          <h2 className="text-2xl font-extrabold">Description</h2>
          <p className="mt-4 max-w-prose whitespace-pre-line leading-relaxed">{p.description}</p>
        </section>
        {p.highlights.length > 0 && (
          <section>
            <h2 className="text-2xl font-extrabold">{p.isDemo ? "Contenu envisagé" : "Contenu"}</h2>
            <ul className="mt-4 space-y-3">
              {p.highlights.map((h) => (
                <li key={h} className="flex gap-3">
                  <Check className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                  {h}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {p.related.length > 0 && (
        <section className="mt-20">
          <h2 className="text-2xl font-extrabold">Dans la même catégorie</h2>
          <div className="mt-8">
            <ProductGrid products={p.related} />
          </div>
        </section>
      )}
    </div>
  );
}
