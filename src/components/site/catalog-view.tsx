import { useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAGE_SIZE } from "@/lib/catalog.functions";
import { categoriesQuery, formatsQuery, productsQuery, type CatalogFilters } from "@/lib/queries";
import { ProductGrid } from "./product-card";
import { Choice, Empty } from "./ui";

const ALL = "tous";
const PRICES = [
  { value: ALL, label: "Tous les prix" },
  { value: "15", label: "Jusqu’à 15 €" },
  { value: "20", label: "Jusqu’à 20 €" },
  { value: "30", label: "Jusqu’à 30 €" },
  { value: "50", label: "Jusqu’à 50 €" },
];
const SORTS = [
  { value: "recent", label: "Plus récents" },
  { value: "prix-asc", label: "Prix croissant" },
  { value: "prix-desc", label: "Prix décroissant" },
  { value: "titre", label: "Titre, de A à Z" },
];

export function CatalogView({
  filters,
  onChange,
  fixedCategory,
}: {
  filters: CatalogFilters;
  onChange: (f: CatalogFilters) => void;
  fixedCategory?: string;
}) {
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: formats } = useSuspenseQuery(formatsQuery);
  const { data } = useSuspenseQuery(
    productsQuery({ ...filters, ...(fixedCategory ? { category: fixedCategory } : {}) }),
  );
  const [text, setText] = useState(filters.q ?? "");
  useEffect(() => setText(filters.q ?? ""), [filters.q]);

  const set = (patch: Record<string, string | number | undefined>) => {
    const next = { ...filters, page: undefined, ...patch };
    onChange(
      Object.fromEntries(
        Object.entries(next).filter(([, v]) => v !== undefined && v !== "" && v !== ALL),
      ),
    );
  };
  const active = Boolean(filters.q || filters.category || filters.format || filters.max);
  const page = Math.max(1, filters.page ?? 1);
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 rounded-xl border bg-secondary p-4 shadow-sm lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
        <form
          role="search"
          className="col-span-2 lg:col-span-1"
          onSubmit={(e) => {
            e.preventDefault();
            set({ q: text.trim() });
          }}
        >
          <Input
            type="search"
            aria-label="Rechercher dans le catalogue"
            placeholder="Rechercher un produit"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onBlur={() => text.trim() !== (filters.q ?? "") && set({ q: text.trim() })}
            className="bg-card"
          />
        </form>
        {!fixedCategory && (
          <Choice
            label="Catégorie"
            value={filters.category ?? ALL}
            onChange={(v) => set({ category: v })}
            options={[
              { value: ALL, label: "Toutes catégories" },
              ...categories.map((c) => ({ value: c.slug, label: c.name })),
            ]}
          />
        )}
        <Choice
          label="Format"
          value={filters.format ?? ALL}
          onChange={(v) => set({ format: v })}
          options={[
            { value: ALL, label: "Tous formats" },
            ...formats.map((f) => ({ value: f, label: f })),
          ]}
        />
        <Choice
          label="Prix maximum"
          value={filters.max ? String(filters.max) : ALL}
          onChange={(v) => set({ max: v === ALL ? undefined : Number(v) })}
          options={PRICES}
        />
        <Choice
          label="Trier"
          value={filters.sort ?? "recent"}
          onChange={(v) => set({ sort: v === "recent" ? undefined : v })}
          options={SORTS}
        />
      </div>
      <div className="mt-6 flex min-h-11 items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {data.total} produit{data.total > 1 ? "s" : ""}
          {filters.q ? ` pour « ${filters.q} »` : ""}
        </p>
        {active && (
          <Button variant="ghost" size="sm" onClick={() => onChange({})}>
            <X /> Effacer les filtres
          </Button>
        )}
      </div>
      <div className="mt-6">
        {data.items.length ? (
          <ProductGrid products={data.items} />
        ) : (
          <Empty title="Aucun produit ne correspond">
            Essayez un mot plus général ou retirez un filtre.
          </Empty>
        )}
      </div>
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-4">
          <Button variant="outline" disabled={page <= 1} onClick={() => set({ page: page - 1 })}>
            Précédent
          </Button>
          <span className="text-sm tabular-nums">
            Page {page} sur {pages}
          </span>
          <Button
            variant="outline"
            disabled={page >= pages}
            onClick={() => set({ page: page + 1 })}
          >
            Suivant
          </Button>
        </nav>
      )}
    </div>
  );
}
