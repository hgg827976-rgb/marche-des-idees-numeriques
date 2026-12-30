import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LegalPage, Todo } from "@/components/site/legal";
import { RouteError } from "@/components/site/ui";
import { settingsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/cgv")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => pageHead("Conditions générales de vente", "Conditions de commande, de prix et de livraison des produits numériques DigitalMarket.", { path: "/cgv" }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Page,
});

function Page() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  return (
    <LegalPage title="Conditions générales de vente" warn="Ce modèle doit être relu par un professionnel du droit pour la Belgique, la France, le Luxembourg et la Suisse.">
      <section><h2>1. Vendeur</h2><p>Les produits sont vendus par <Todo v={s["company_name"]} />, dont l’identité complète figure dans les <Link to="/mentions-legales" className="text-primary underline">mentions légales</Link>. Les ventes de vendeurs tiers ne sont pas ouvertes.</p></section>
      <section><h2>2. Produits</h2><p>Les produits sont des contenus numériques, sans support matériel. Le format et le contenu sont décrits sur chaque fiche. Les fiches marquées « Démo » sont des exemples et ne constituent pas une offre de vente.</p></section>
      <section><h2>3. Prix et taxes</h2><p>Les prix sont affichés en euros. Le traitement de la TVA selon le pays de l’acheteur reste à définir et à valider avant l’ouverture des ventes.</p></section>
      <section><h2>4. Commande et paiement</h2><p>La commande exige un compte et l’acceptation des présentes conditions. Elle est définitive après confirmation du paiement. Aucun paiement n’est actuellement encaissé.</p></section>
      <section><h2>5. Livraison</h2><p>Après confirmation du paiement, l’accès est ouvert dans la bibliothèque du compte. Le nombre de téléchargements est limité à cinq par produit. Le service client peut rétablir un accès en cas de difficulté.</p></section>
      <section><h2>6. Droit de rétractation</h2><p>La fourniture immédiate d’un contenu numérique peut entraîner la perte du droit de rétractation, uniquement avec votre accord exprès et votre reconnaissance préalable, lorsque la loi applicable le prévoit. Voir la <Link to="/remboursement" className="text-primary underline">politique de remboursement</Link>.</p></section>
      <section><h2>7. Garanties et responsabilité</h2><p>Vos droits légaux de consommateur, notamment en matière de conformité des contenus numériques, restent applicables. Les modalités par pays sont à compléter.</p></section>
      <section><h2>8. Droit applicable et litiges</h2><p>Droit applicable, juridiction et médiation : <Todo v={s["mediator"]} /></p></section>
    </LegalPage>
  );
}
