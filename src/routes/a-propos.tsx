import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/a-propos")({
  head: () => pageHead("À propos", "Le projet DigitalMarket : une boutique francophone de produits numériques, ouverte progressivement aux créateurs.", { path: "/a-propos" }),
  component: () => (
    <div className="shell grid gap-10 py-10 md:py-16 lg:grid-cols-[1fr_1.3fr]">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Une boutique d’outils numériques, en français.</h1>
      <div className="max-w-prose space-y-6 text-lg leading-relaxed">
        <p>DigitalMarket rassemble des ebooks, des templates, des prompts, des formations, des tableurs et des ressources marketing dans un même catalogue.</p>
        <p>Le projet commence en Belgique, avec les produits de la boutique. La France, le Luxembourg et la Suisse suivront. Les créateurs pourront ensuite proposer leurs propres produits, vérifiés avant leur mise en ligne.</p>
        <p>Le site est en préparation. Les fiches de démonstration sont signalées, et nous n’affichons ni avis inventés ni chiffres de vente fictifs.</p>
        <Button asChild size="lg"><Link to="/catalogue">Voir le catalogue</Link></Button>
      </div>
    </div>
  ),
});
