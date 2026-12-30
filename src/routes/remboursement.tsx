import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LegalPage, Todo } from "@/components/site/legal";
import { RouteError } from "@/components/site/ui";
import { settingsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/remboursement")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => pageHead("Politique de remboursement", "Droit de rétractation, contenus numériques et demandes de remboursement sur DigitalMarket.", { path: "/remboursement" }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Page,
});

function Page() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  return (
    <LegalPage title="Politique de remboursement" warn="Les règles diffèrent entre les pays de l’Union européenne et la Suisse et doivent être vérifiées pour chaque marché.">
      <section><h2>Droit de rétractation</h2><p>Dans l’Union européenne, un achat à distance ouvre en principe un délai de rétractation de quatorze jours. Pour un contenu numérique sans support matériel, ce droit peut prendre fin dès le début de la fourniture si vous avez donné votre accord exprès et reconnu cette conséquence.</p></section>
      <section><h2>Vos accords</h2><p>Ces accords sont demandés séparément avant la commande. Leur date est enregistrée avec la commande et visible dans votre compte.</p></section>
      <section><h2>Produit défectueux ou non conforme</h2><p>La perte du droit de rétractation ne supprime pas vos droits si un fichier est inutilisable ou ne correspond pas à sa description. <Link to="/contact" search={{ sujet: "commande" }} className="text-primary underline">Contactez-nous</Link> avec votre numéro de commande.</p></section>
      <section><h2>Effet d’un remboursement</h2><p>Quand une commande est intégralement remboursée, les accès aux fichiers correspondants sont retirés.</p></section>
      <section><h2>Coordonnées</h2><p>Demandes de rétractation et de remboursement : <Todo v={s["contact_email"]} /></p></section>
    </LegalPage>
  );
}
