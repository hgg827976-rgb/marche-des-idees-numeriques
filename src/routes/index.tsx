import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/site/header";
import { ProductCover } from "@/components/site/product-cover";
import { ProductGrid } from "@/components/site/product-card";
import { RouteError } from "@/components/site/ui";
import { LatestNews } from "@/components/site/news-list";
import { categoriesQuery, newsQuery, productsQuery, topicsQuery } from "@/lib/queries";
import { staticHead, siteUrl } from "@/lib/seo";

const featured = productsQuery({ featured: true });
const latest = newsQuery({ size: 3 });

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(featured),
      context.queryClient.ensureQueryData(latest),
      context.queryClient.ensureQueryData(topicsQuery),
    ]);
  },
  head: ({ matches }) => staticHead("/", { matches, jsonLd: [
          { "@context": "https://schema.org", "@type": "WebSite", name: "DigitalMarket", url: siteUrl("/"), inLanguage: "fr" },
          { "@context": "https://schema.org", "@type": "Organization", name: "DigitalMarket", url: siteUrl("/"), logo: siteUrl("/favicon.svg"), slogan: "Les meilleurs outils numériques, au même endroit." },
        ],
      },
    ),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Home,
});

const EXT: Record<string, string> = {
  "ebooks-guides": "PDF",
  "prompts-ia": "TXT",
  templates: "DOCX",
  formations: "MP4",
  "fichiers-excel": "XLSX",
  "ressources-marketing": "ZIP",
};

const STEPS = [
  ["Choisissez", "Chaque fiche indique le format, le prix en euros et ce que contient le produit."],
  ["Commandez", "Créez un compte : vos commandes et vos accords y sont conservés."],
  ["Retrouvez vos fichiers", "Après un paiement confirmé, vos fichiers apparaissent dans votre bibliothèque personnelle."],
];

function Home() {
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: products } = useSuspenseQuery(featured);
  const { data: news } = useSuspenseQuery(latest);
  const { data: topics } = useSuspenseQuery(topicsQuery);
  return (
    <>
      <section className="overflow-hidden bg-night text-night-foreground">
        <div className="shell grid items-center gap-12 pb-16 pt-10 lg:grid-cols-[1.1fr_1fr] lg:py-20">
          <div className="min-w-0">
            <h1 className="text-[2.125rem] font-extrabold leading-[1.05] sm:text-6xl">Les meilleurs outils numériques, au même endroit.</h1>
            <p className="mt-5 max-w-lg text-lg text-night-muted">
              Ebooks, templates, prompts, formations et tableurs en français, pour travailler plus simplement.
            </p>
            <SearchBar big className="mt-8 max-w-xl" />
            <div className="mt-5 flex flex-wrap gap-x-5 text-sm text-night-muted">
              {categories.slice(0, 4).map((c) => (
                <Link key={c.id} to="/categories/$slug" params={{ slug: c.slug }} className="py-2 underline decoration-night-muted/50 underline-offset-4 hover:text-night-foreground">
                  {c.name}
                </Link>
              ))}
            </div>
          </div>
          <div className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4 lg:-mr-24 lg:rotate-[-4deg]" aria-hidden="true">
            {(["fichiers-excel", "ressources-marketing", "templates", "prompts-ia"] as const).map((c, i) => (
              <ProductCover key={c} category={c} format={EXT[c] ?? ""} isDemo={false} className={i % 2 ? "lg:translate-y-10" : ""} />
            ))}
          </div>
        </div>
      </section>

      <section className="shell py-16 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">À découvrir</h2>
            <p className="mt-2 max-w-xl text-muted-foreground">
              Ces produits sont des exemples de présentation. Ils seront remplacés avant l’ouverture des ventes.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/catalogue">Tout le catalogue <ArrowRight /></Link>
          </Button>
        </div>
        <div className="mt-10">
          <ProductGrid products={products.items.slice(0, 4)} />
        </div>
      </section>

      <section className="bg-secondary">
        <div className="shell py-16 md:py-24">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Cherchez par type de fichier</h2>
          <ul className="mt-8 border-t border-input md:grid md:grid-cols-2 md:gap-x-12">
            {categories.map((c) => (
              <li key={c.id} className="border-b border-input">
                <Link to="/categories/$slug" params={{ slug: c.slug }} className="group grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-4 py-6 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
                  <span className="type-ext text-2xl text-primary" aria-hidden="true">.{EXT[c.slug] ?? "ZIP"}</span>
                  <span className="min-w-0">
                    <span className="block text-lg font-bold group-hover:text-primary">{c.name}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{c.description}</span>
                  </span>
                  <ArrowRight className="size-5 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <LatestNews items={news.items} topics={topics} />

      <section className="shell pt-16 md:pt-24">
        <div className="flex flex-col gap-6 rounded-lg bg-accent p-6 sm:p-10 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h2 className="text-3xl font-extrabold">Besoin d’un CV ?</h2>
            <p className="mt-2 max-w-xl text-muted-foreground">Notez votre parcours, l’IA rédige les textes et vous téléchargez le PDF. L’outil est gratuit.</p>
          </div>
          <Button asChild size="lg" className="shrink-0"><Link to="/generateur-cv">Créer mon CV</Link></Button>
        </div>
      </section>

      <section className="shell grid gap-10 py-16 md:py-24 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="text-3xl font-extrabold sm:text-4xl">De la fiche au fichier, en trois étapes</h2>
        <ol className="space-y-8">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="grid grid-cols-[3rem_1fr] gap-2">
              <span className="text-3xl font-extrabold tabular-nums text-primary">{i + 1}</span>
              <div>
                <h3 className="text-xl font-bold">{t}</h3>
                <p className="mt-1 max-w-lg text-muted-foreground">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="shell flex flex-col gap-6 py-14 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-3xl font-extrabold">Vous créez des produits numériques ?</h2>
            <p className="mt-2 max-w-xl">Présentez votre projet dès maintenant. Les ventes de créateurs tiers ouvriront dans un second temps.</p>
          </div>
          <Button asChild size="lg" variant="secondary"><Link to="/vendre">Préparer mon espace vendeur</Link></Button>
        </div>
      </section>
    </>
  );
}
