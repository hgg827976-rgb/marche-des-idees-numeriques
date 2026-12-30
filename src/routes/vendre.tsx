import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/site/ui";
import { pageHead } from "@/lib/seo";

const STEPS = [
  ["Envoyez votre demande", "Présentez votre boutique, votre pays et les produits que vous souhaitez proposer."],
  ["Attendez la validation", "Chaque demande est examinée manuellement. Vous suivez son statut dans votre espace."],
  ["Préparez vos fiches", "Créez vos produits et envoyez vos fichiers. Aucun produit n’est publié sans approbation."],
];
export const Route = createFileRoute("/vendre")({
  head: () => pageHead("Devenir vendeur", "Demandez un espace vendeur DigitalMarket et préparez vos fiches produits avant l’ouverture des ventes de créateurs.", { path: "/vendre" }),
  component: () => (
    <>
      <section className="bg-night text-night-foreground">
        <div className="shell py-14 md:py-20">
          <h1 className="max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl">Préparez votre boutique de produits numériques.</h1>
          <p className="mt-5 max-w-xl text-lg text-night-muted">Les demandes sont ouvertes aux créateurs de Belgique, de France, du Luxembourg et de Suisse.</p>
          <Button asChild size="lg" className="mt-8"><Link to="/vendeur">Envoyer une demande</Link></Button>
        </div>
      </section>
      <section className="shell max-w-4xl py-14 md:py-20">
        <ol className="space-y-8">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="grid grid-cols-[3rem_1fr] gap-2">
              <span className="text-3xl font-extrabold text-primary">{i + 1}</span>
              <div><h2 className="text-xl font-bold">{t}</h2><p className="mt-1 text-muted-foreground">{d}</p></div>
            </li>
          ))}
        </ol>
        <div className="mt-12"><Notice tone="warning"><strong>Les ventes de créateurs ne sont pas encore ouvertes.</strong> Aucun versement n’est possible et aucune commission n’est fixée à ce stade.</Notice></div>
      </section>
    </>
  ),
});
