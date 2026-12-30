import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NEWS_NAME, NEWS_PATH } from "@/lib/articles";
import { formatDate } from "@/lib/format";
import { NEWS_PAGE_SIZE, type NewsCard } from "@/lib/news.functions";
import { type NewsFilters, newsQuery, topicsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { Choice, Empty } from "./ui";

export interface Topic { id: string; slug: string; name: string; description: string }

export function TopicLinks({ topics, active, className }: { topics: Topic[]; active?: string; className?: string }) {
  const chip = "inline-flex min-h-11 items-center rounded-md border px-3 py-2 text-sm font-medium hover:border-primary hover:text-primary";
  return (
    <nav aria-label="Thèmes d’actualité" className={cn("flex flex-wrap gap-2", className)}>
      {active !== undefined && <Link to={NEWS_PATH} className={cn(chip, active === "" && "border-primary bg-primary text-primary-foreground hover:text-primary-foreground")}>Tous les thèmes</Link>}
      {topics.map((t) => (
        <Link key={t.id} to="/actualite-ia-tech/themes/$topic" params={{ topic: t.slug }} className={cn(chip, active === t.slug && "border-primary bg-primary text-primary-foreground hover:text-primary-foreground")}>{t.name}</Link>
      ))}
    </nav>
  );
}

/** Sans image autorisée, un panneau typographique remplace la photo : aucune image n'est empruntée aux sources. */
export function NewsCover({ item, priority = false }: { item: Pick<NewsCard, "cover" | "coverAlt" | "topic">; priority?: boolean }) {
  return (
    <div className="@container relative aspect-[16/9] overflow-hidden rounded-lg bg-night text-night-foreground">
      {item.cover ? (
        <img src={item.cover.src} {...(item.cover.small ? { srcSet: `${item.cover.small} 800w, ${item.cover.src} 1600w`, sizes: "(min-width: 64rem) 25rem, 100vw" } : {})} alt={item.coverAlt} width={1600} height={900} loading={priority ? "eager" : "lazy"} className="size-full object-cover" />
      ) : (
        <span aria-hidden="true" className="type-ext absolute -left-[1cqw] bottom-[6cqw] text-[24cqw] text-sky">.NEWS</span>
      )}
    </div>
  );
}

export interface NewsGridProps { items: NewsCard[]; level?: "h2" | "h3" }
export function NewsGrid({ items, level: Title = "h2" }: NewsGridProps) {
  return (
    <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((n, i) => (
        <li key={n.slug} className="group relative min-w-0">
          <NewsCover item={n} priority={i < 3} />
          <p className="mt-4 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
            {n.topic && <span className="font-semibold text-primary">{n.topic.name}</span>}
            {n.publishedAt && <time dateTime={n.publishedAt}>{formatDate(n.publishedAt)}</time>}
          </p>
          <Title className="mt-1 text-xl font-bold">
            <Link to="/actualite-ia-tech/$slug" params={{ slug: n.slug }} className="after:absolute after:inset-0 group-hover:text-primary focus-visible:outline-hidden focus-visible:after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring">{n.title}</Link>
          </Title>
          <p className="mt-2 text-muted-foreground">{n.excerpt}</p>
        </li>
      ))}
    </ul>
  );
}

/** Bloc de l'accueil : les derniers articles, ou les thèmes suivis tant que rien n'est publié. */
export function LatestNews({ items, topics }: { items: NewsCard[]; topics: Topic[] }) {
  return (
    <section className="shell pt-16 md:pt-24">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-extrabold sm:text-4xl">{NEWS_NAME}</h2>
          <p className="mt-2 max-w-xl text-muted-foreground">{items.length ? "Des informations datées, avec leurs sources." : "Les premiers articles sont en préparation. Voici les thèmes que nous suivrons."}</p>
        </div>
        <Button asChild variant="outline"><Link to={NEWS_PATH}>Toute l’actualité <ArrowRight /></Link></Button>
      </div>
      <div className="mt-8">{items.length ? <NewsGrid items={items} level="h3" /> : <TopicLinks topics={topics} />}</div>
    </section>
  );
}

const PERIODS = [
  { value: "0", label: "Toutes les dates" },
  { value: "7", label: "7 derniers jours" },
  { value: "30", label: "30 derniers jours" },
  { value: "365", label: "12 derniers mois" },
];
const SORTS = [{ value: "recent", label: "Plus récents" }, { value: "ancien", label: "Plus anciens" }];

export function NewsBrowser({ filters, topic = "", onChange }: { filters: NewsFilters; topic?: string; onChange: (f: NewsFilters) => void }) {
  const { data: topics } = useSuspenseQuery(topicsQuery);
  const { data } = useSuspenseQuery(newsQuery({ ...filters, ...(topic ? { topic } : {}) }));
  const [text, setText] = useState(filters.q ?? "");
  useEffect(() => setText(filters.q ?? ""), [filters.q]);
  const set = (patch: { [K in keyof NewsFilters]?: NewsFilters[K] | undefined }) => {
    const next = { ...filters, page: undefined, ...patch };
    onChange(Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined && v !== "" && v !== 0)));
  };
  const page = Math.max(1, filters.page ?? 1);
  const pages = Math.max(1, Math.ceil(data.total / NEWS_PAGE_SIZE));
  const active = Boolean(filters.q || filters.days);
  return (
    <div>
      <TopicLinks topics={topics} active={topic} />
      <div className="mt-5 grid grid-cols-2 gap-3 rounded-lg bg-secondary p-4 lg:grid-cols-[2fr_1fr_1fr]">
        <form role="search" className="col-span-2 lg:col-span-1" onSubmit={(e) => { e.preventDefault(); set({ q: text.trim() }); }}>
          <Input type="search" aria-label="Rechercher dans l’actualité" placeholder="Rechercher un article" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() !== (filters.q ?? "") && set({ q: text.trim() })} className="bg-card" />
        </form>
        <Choice label="Période" value={String(filters.days ?? 0)} onChange={(v) => set({ days: Number(v) })} options={PERIODS} />
        <Choice label="Trier" value={filters.sort ?? "recent"} onChange={(v) => set({ sort: v === "recent" ? undefined : v })} options={SORTS} />
      </div>
      <div className="mt-6 flex min-h-11 items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground" aria-live="polite">{data.total} article{data.total > 1 ? "s" : ""}{filters.q ? ` pour « ${filters.q} »` : ""}</p>
        {active && <Button variant="ghost" size="sm" onClick={() => onChange({})}><X /> Effacer les filtres</Button>}
      </div>
      <div className="mt-4">
        {data.items.length ? <NewsGrid items={data.items} /> : active ? (
          <Empty title="Aucun article ne correspond">Essayez un mot plus général ou une période plus longue.</Empty>
        ) : (
          <Empty title="Aucun article publié pour le moment">Les premiers articles apparaîtront ici, avec leurs dates et leurs sources.<div className="mt-4"><Button asChild variant="outline"><Link to="/guides">Lire nos guides</Link></Button></div></Empty>
        )}
      </div>
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-12 flex items-center justify-center gap-4">
          <Button variant="outline" disabled={page <= 1} onClick={() => set({ page: page - 1 })}>Précédent</Button>
          <span className="text-sm tabular-nums">Page {page} sur {pages}</span>
          <Button variant="outline" disabled={page >= pages} onClick={() => set({ page: page + 1 })}>Suivant</Button>
        </nav>
      )}
    </div>
  );
}
