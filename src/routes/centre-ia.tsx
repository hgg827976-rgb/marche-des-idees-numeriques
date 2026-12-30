import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bot, BookOpenText, CircleHelp, Newspaper, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

const AREAS = [
  {
    to: "/prompts",
    icon: BookOpenText,
    title: "Bibliothèque de prompts",
    description: "Partez de modèles pratiques et adaptez-les à votre contexte.",
    label: "Explorer les prompts",
  },
  {
    to: "/outils-ia",
    icon: Bot,
    title: "Annuaire des outils IA",
    description: "Consultez les liens officiels et vérifiez les informations auprès des éditeurs.",
    label: "Voir l’annuaire",
  },
  {
    to: "/actualites",
    icon: Newspaper,
    title: "Guides et actualités",
    description: "Retrouvez les contenus publiés et validés par l’équipe éditoriale.",
    label: "Lire les contenus",
  },
] as const;

export const Route = createFileRoute("/centre-ia")({
  head: () =>
    pageHead(
      "Centre d’intelligence artificielle",
      "Prompts, ressources et contenus IA. Les fonctions de génération nécessitent une intégration qui n’est pas encore configurée.",
    ),
  component: AiCenter,
});

function AiCenter() {
  return (
    <div className="shell py-10 md:py-16">
      <section className="relative overflow-hidden rounded-3xl bg-night px-6 py-10 text-night-foreground sm:px-10 md:py-14">
        <div
          className="pointer-events-none absolute -right-20 -top-28 size-80 rounded-full bg-primary/30 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm text-night-muted">
            <Sparkles className="size-4 text-sky" aria-hidden="true" />
            Ressources pour travailler avec l’IA
          </p>
          <h1 className="mt-5 text-4xl font-extrabold sm:text-5xl">
            Le Centre IA, sans promesses artificielles.
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-night-muted">
            Explorez des modèles de prompts, des liens vers les sites officiels et des ressources
            éditoriales.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/prompts">
                Explorer les prompts <ArrowRight />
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
        </div>
      </section>

      <section className="mt-10 grid gap-4 md:grid-cols-3">
        {AREAS.map(({ to, icon: Icon, title, description, label }) => (
          <article
            key={to}
            className="rounded-2xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-accent text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-xl font-bold">{title}</h2>
            <p className="mt-2 min-h-12 text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
            <Button asChild variant="link" className="mt-3 h-auto p-0">
              <Link to={to}>
                {label} <ArrowRight />
              </Link>
            </Button>
          </article>
        ))}
      </section>

      <section className="mt-10 rounded-2xl border border-sky/30 bg-sky/5 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <CircleHelp className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h2 className="font-bold">Génération IA non connectée</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Aucun assistant ne génère du contenu sur ce site pour le moment. Une connexion à un
              fournisseur, des clés secrètes et des règles de coûts seraient nécessaires avant
              d’activer cette fonction. Les prompts proposés sont des modèles à copier et adapter.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
