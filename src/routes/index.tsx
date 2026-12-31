import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bot,
  BookOpenText,
  Compass,
  Newspaper,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/site/header";
import { ProductGrid } from "@/components/site/product-card";
import { RouteError } from "@/components/site/ui";
import { categoriesQuery, guidesQuery, productsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

const featured = productsQuery({ featured: true });

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(featured),
      context.queryClient.ensureQueryData(guidesQuery),
    ]);
  },
  head: () =>
    pageHead(
      "DigitalMarket : ebooks, templates, prompts et fichiers Excel",
      "Ebooks, prompts IA, templates, formations, fichiers Excel et ressources marketing réunis dans une boutique francophone.",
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
  [
    "Retrouvez vos fichiers",
    "Après un paiement confirmé, vos fichiers apparaissent dans votre bibliothèque personnelle.",
  ],
];

const QUICK_LINKS = [
  { to: "/catalogue", label: "Marketplace", detail: "Ressources numériques", icon: Compass },
  { to: "/centre-ia", label: "Centre IA", detail: "Explorer les ressources", icon: Sparkles },
  { to: "/prompts", label: "Prompts IA", detail: "Modèles à adapter", icon: BookOpenText },
  { to: "/outils-ia", label: "Outils IA", detail: "Liens officiels", icon: Bot },
  { to: "/actualites", label: "Actualités", detail: "Guides éditoriaux", icon: Newspaper },
  { to: "/communaute", label: "Communauté", detail: "Un espace en préparation", icon: UsersRound },
] as const;

function Home() {
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: products } = useSuspenseQuery(featured);
  const { data: guides } = useSuspenseQuery(guidesQuery);
  return (
    <>
      <section className="overflow-hidden bg-night text-night-foreground">
        <div className="relative isolate overflow-hidden">
          <div
            className="pointer-events-none absolute -right-32 top-[-12rem] -z-10 size-[34rem] rounded-full bg-primary/25 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-48 left-1/4 -z-10 size-[28rem] rounded-full bg-sky/15 blur-3xl"
            aria-hidden="true"
          />
          <div className="shell grid items-center gap-12 pb-16 pt-12 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
            <div className="min-w-0">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-night-muted">
                <Sparkles className="size-4 text-sky" aria-hidden="true" />
                Marketplace numérique & ressources IA
              </p>
              <h1 className="mt-5 max-w-3xl text-[2.35rem] font-extrabold leading-[1.04] sm:text-6xl">
                Tout l’univers numérique et l’intelligence artificielle,{" "}
                <span className="text-sky">au même endroit.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-night-muted">
                Découvrez des ressources numériques, des prompts et des outils IA à explorer en
                toute clarté.
              </p>
              <SearchBar big className="mt-8 max-w-xl" />
              <div className="mt-4 flex flex-wrap gap-3">
                <Button asChild size="lg" variant="secondary">
                  <Link to="/catalogue">
                    Explorer <ArrowRight />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-white/20 bg-white/5 text-white hover:bg-white/10 hover:text-white"
                >
                  <Link to="/outils-ia">Découvrir les outils IA</Link>
                </Button>
              </div>
              <div className="mt-5 flex flex-wrap gap-x-5 text-sm text-night-muted">
                {categories.slice(0, 4).map((c) => (
                  <Link
                    key={c.id}
                    to="/categories/$slug"
                    params={{ slug: c.slug }}
                    className="py-2 underline decoration-night-muted/50 underline-offset-4 hover:text-night-foreground"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
            <div className="relative mx-auto w-full max-w-lg">
              <div
                className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-primary/30 via-sky/10 to-transparent blur-xl"
                aria-hidden="true"
              />
              <div className="relative rounded-3xl border border-white/10 bg-night-raised/80 p-4 shadow-2xl backdrop-blur sm:p-5">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-primary/20 text-sky">
                      <Sparkles className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-bold">Votre espace numérique</p>
                      <p className="text-xs text-night-muted">Ressources réunies au même endroit</p>
                    </div>
                  </div>
                  <span
                    className="size-2 rounded-full bg-success"
                    aria-label="Interface disponible"
                  />
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {QUICK_LINKS.slice(0, 4).map(({ to, label, detail, icon: Icon }) => (
                    <Link
                      key={to}
                      to={to}
                      className="group rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition-colors hover:border-sky/40 hover:bg-white/[0.08] focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-sky"
                    >
                      <Icon className="size-5 text-sky" aria-hidden="true" />
                      <p className="mt-4 text-sm font-bold">{label}</p>
                      <p className="mt-1 text-xs text-night-muted">{detail}</p>
                    </Link>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-xs text-night-muted">
                  <span className="size-1.5 rounded-full bg-sky" aria-hidden="true" />
                  Des informations claires, sans faux chiffres ni faux avis.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-12 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold sm:text-3xl">Explorer la plateforme</h2>
            <p className="mt-2 text-muted-foreground">
              Accédez rapidement aux ressources et rubriques disponibles.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/centre-ia">
              Découvrir le Centre IA <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map(({ to, label, detail, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="group flex items-center gap-4 rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{label}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{detail}</span>
              </span>
              <ArrowRight
                className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          ))}
        </div>
      </section>

      <section className="shell py-16 md:py-24">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">À découvrir</h2>
            <p className="mt-2 max-w-xl text-muted-foreground">
              Découvrez notre sélection. Les fiches de démonstration sont clairement identifiées.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link to="/catalogue">
              Tout le catalogue <ArrowRight />
            </Link>
          </Button>
        </div>
        <div className="mt-10">
          <ProductGrid products={products.items.slice(0, 4)} />
        </div>
      </section>

      <section className="bg-secondary">
        <div className="shell grid gap-8 py-16 md:grid-cols-[0.8fr_1.2fr] md:py-20">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">Centre IA</p>
            <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">
              Des ressources utiles, sans IA simulée.
            </h2>
            <p className="mt-3 max-w-md text-muted-foreground">
              Parcourez des prompts prêts à adapter et des liens officiels. La génération de texte
              n’est pas encore connectée.
            </p>
            <Button asChild className="mt-5">
              <Link to="/centre-ia">
                Explorer le Centre IA <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              to="/prompts"
              className="rounded-2xl border bg-card p-5 transition-shadow hover:shadow-md"
            >
              <BookOpenText className="size-5 text-primary" aria-hidden="true" />
              <h3 className="mt-4 font-bold">Modèles de prompts</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Recherche, catégories, copie et favoris locaux.
              </p>
            </Link>
            <Link
              to="/outils-ia"
              className="rounded-2xl border bg-card p-5 transition-shadow hover:shadow-md"
            >
              <Bot className="size-5 text-primary" aria-hidden="true" />
              <h3 className="mt-4 font-bold">Annuaire d’outils</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Liens officiels, sans tarifs non vérifiés.
              </p>
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-secondary">
        <div className="shell py-16 md:py-24">
          <h2 className="text-3xl font-extrabold sm:text-4xl">Cherchez par type de fichier</h2>
          <ul className="mt-8 border-t border-input md:grid md:grid-cols-2 md:gap-x-12">
            {categories.map((c) => (
              <li key={c.id} className="border-b border-input">
                <Link
                  to="/categories/$slug"
                  params={{ slug: c.slug }}
                  className="group grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-center gap-4 py-6 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <span className="type-ext text-2xl text-primary" aria-hidden="true">
                    .{EXT[c.slug] ?? "ZIP"}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-lg font-bold group-hover:text-primary">
                      {c.name}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {c.description}
                    </span>
                  </span>
                  <ArrowRight
                    className="size-5 transition-transform motion-safe:group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {guides.length > 0 && (
        <section className="shell py-16 md:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-primary">
                Éditorial
              </p>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Guides et actualités</h2>
              <p className="mt-2 text-muted-foreground">
                Des contenus publiés par l’équipe, sans publication automatique.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/actualites">
                Tous les articles <ArrowRight />
              </Link>
            </Button>
          </div>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {guides.slice(0, 3).map((guide) => (
              <article key={guide.slug} className="rounded-2xl border bg-card p-5">
                <h3 className="text-lg font-bold">
                  <Link
                    to="/guides/$slug"
                    params={{ slug: guide.slug }}
                    className="hover:text-primary"
                  >
                    {guide.title}
                  </Link>
                </h3>
                <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{guide.excerpt}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="shell grid gap-10 py-16 md:py-24 lg:grid-cols-[1fr_1.6fr]">
        <h2 className="text-3xl font-extrabold sm:text-4xl">
          De la fiche au fichier, en trois étapes
        </h2>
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
            <p className="mt-2 max-w-xl">
              Présentez votre projet dès maintenant. Les ventes de créateurs tiers ouvriront dans un
              second temps.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary">
              <Link to="/auth">Créer un compte gratuitement</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white"
            >
              <Link to="/vendre">Espace créateur</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
