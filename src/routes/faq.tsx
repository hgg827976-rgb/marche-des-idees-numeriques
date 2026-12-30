import { createFileRoute, Link } from "@tanstack/react-router";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { PageTitle } from "@/components/site/ui";
import { pageHead } from "@/lib/seo";

const QA = [
  ["Puis-je acheter dès maintenant ?", "Pas encore. Le paiement n’est pas ouvert et les produits visibles sont des exemples. Les fiches marquées « Démo » ne sont pas disponibles à l’achat."],
  ["Comment recevrai-je mes fichiers ?", "Après un paiement confirmé, le produit apparaîtra dans votre bibliothèque. Chaque lien de téléchargement est personnel et valable une minute. Vous pouvez en demander un nouveau, dans la limite prévue."],
  ["Combien de fois puis-je télécharger un produit ?", "Cinq fois par produit acheté. Si vous rencontrez un problème, contactez-nous avec votre numéro de commande."],
  ["Puis-je me rétracter ?", "La fourniture immédiate d’un contenu numérique peut mettre fin au droit de rétractation, avec votre accord exprès et lorsque la loi applicable le prévoit. Cet accord vous est demandé avant la commande."],
  ["Dans quels pays le site est-il prévu ?", "Le lancement est prévu en Belgique, puis en France, au Luxembourg et en Suisse. Les prix sont affichés en euros."],
  ["Puis-je vendre mes propres produits ?", "Vous pouvez envoyer une demande et préparer vos fiches si elle est acceptée. Les ventes et les versements aux créateurs ne sont pas encore actifs."],
  ["Comment supprimer mon compte ou obtenir mes données ?", "Votre profil permet d’exporter vos données et d’envoyer une demande de suppression."],
] as const;

export const Route = createFileRoute("/faq")({
  head: () => pageHead("Questions fréquentes", "Commandes, téléchargements, rétractation et espace vendeur : les réponses aux questions sur DigitalMarket.", { path: "/faq" }),
  component: () => (
    <div className="shell max-w-3xl py-10 md:py-14">
      <PageTitle title="Questions fréquentes" />
      <Accordion type="single" collapsible className="mt-8">
        {QA.map(([q, a]) => (
          <AccordionItem key={q} value={q}>
            <AccordionTrigger className="py-5 text-left text-lg font-bold">{q}</AccordionTrigger>
            <AccordionContent className="text-base leading-relaxed text-muted-foreground">{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <p className="mt-10">Vous ne trouvez pas votre réponse ? <Link to="/contact" className="font-semibold text-primary underline">Écrivez-nous</Link>.</p>
    </div>
  ),
});
