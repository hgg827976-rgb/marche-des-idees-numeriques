import { Link } from "@tanstack/react-router";
import type { ProductCard as Product } from "@/lib/catalog.functions";
import { formatPrice } from "@/lib/format";
import { ProductCover } from "./product-cover";

export function ProductCard({ product: p }: { product: Product }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border bg-card p-2 shadow-sm transition-shadow hover:shadow-lg">
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card p-3 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-lg motion-reduce:transition-none">
      <ProductCover
        format={p.format}
        category={p.categorySlug}
        isDemo={p.isDemo}
        className="rounded-xl transition-transform duration-300 motion-safe:group-hover:scale-[1.015]"
      />
      <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
        <p className="text-sm text-muted-foreground">{p.categoryName}</p>
        <h3 className="mt-1 text-lg font-bold leading-snug">
          <Link
            to="/produit/$slug"
            params={{ slug: p.slug }}
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-hidden focus-visible:after:ring-3 focus-visible:after:ring-ring group-hover:text-primary"
          >
            {p.title}
          </Link>
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">{p.shortDescription}</p>
        <p className="mt-3 text-lg font-bold tabular-nums">{formatPrice(p.priceCents)}</p>
        {p.isDemo && (
          <p className="mt-1 text-xs font-medium text-warning">Démo — non disponible à l’achat</p>
        )}
        {!p.purchasable && !p.isDemo && (
          <p className="mt-1 text-xs font-medium text-muted-foreground">Bientôt en vente</p>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {p.shortDescription}
        </p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-5">
          <p className="text-lg font-extrabold tabular-nums">{formatPrice(p.priceCents)}</p>
          <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
            {p.format}
          </span>
        </div>
        {p.isDemo && (
          <p className="mt-1 text-xs font-medium text-warning">Démo — non disponible à l’achat</p>
        )}
        {!p.purchasable && (
          <p className="mt-1 text-xs font-medium text-muted-foreground">Bientôt en vente</p>
        )}
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:gap-5 xl:grid-cols-4">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
