import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle, ShieldCheck, UsersRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/communaute")({
  head: () =>
    pageHead(
      "Communauté",
      "Informations sur l’espace communautaire DigitalMarket et les protections prévues.",
      { noindex: true },
    ),
  component: Community,
});

function Community() {
  return (
    <div className="shell max-w-4xl py-10 md:py-14">
      <span className="grid size-12 place-items-center rounded-2xl bg-accent text-primary">
        <UsersRound className="size-6" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-4xl font-extrabold sm:text-5xl">
        Une communauté, à construire ensemble.
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
        Les profils publics, publications, commentaires et réactions ne sont pas encore activés.
        Aucun fil de discussion ni activité fictive n’est affiché.
      </p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border bg-card p-5">
          <MessageCircle className="size-5 text-primary" aria-hidden="true" />
          <h2 className="mt-3 font-bold">Discussions à venir</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Un espace d’échange nécessitera des règles de publication, de signalement et de
            modération.
          </p>
        </section>
        <section className="rounded-2xl border bg-card p-5">
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
          <h2 className="mt-3 font-bold">Modération d’abord</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Les outils de contrôle et les permissions côté serveur devront être prêts avant
            l’ouverture des contributions.
          </p>
        </section>
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/vendre">Découvrir l’espace créateur</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/contact">Contacter l’équipe</Link>
        </Button>
      </div>
    </div>
  );
}
