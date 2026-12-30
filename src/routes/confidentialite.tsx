import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LegalPage, Todo } from "@/components/site/legal";
import { RouteError } from "@/components/site/ui";
import { settingsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/confidentialite")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => pageHead("Politique de confidentialité", "Données utilisées par DigitalMarket, finalités, durées de conservation et droits des personnes.", { path: "/confidentialite" }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Page,
});

function Page() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  return (
    <LegalPage title="Politique de confidentialité" warn="Les bases légales, durées et sous-traitants doivent être confirmés selon votre activité réelle.">
      <section><h2>Responsable du traitement</h2><p><Todo v={s["company_name"]} />, joignable à l’adresse <Todo v={s["contact_email"]} />.</p></section>
      <section><h2>Données utilisées</h2>
        <ul>
          <li>Compte : e-mail, nom affiché et pays, pour vous identifier et gérer vos commandes.</li>
          <li>Commandes : produits, montants, pays de facturation et accords donnés, pour exécuter le contrat et tenir les comptes.</li>
          <li>Téléchargements : date et résultat, pour livrer les fichiers et limiter les abus.</li>
          <li>Contact et demandes vendeur : informations que vous envoyez, pour vous répondre.</li>
          <li>Panier : conservé dans votre navigateur. Il n’est copié dans votre compte qu’avec votre accord pour les rappels.</li>
          <li>Générateur de CV : votre brouillon est enregistré dans votre navigateur. Si vous lancez la rédaction par IA, votre parcours et l’offre d’emploi collée sont transmis au service d’IA (modèle OpenAI, par l’intermédiaire de Lovable), sans les champs nom, e-mail, téléphone, ville et lien. Une copie de cet échange peut être conservée dans les journaux techniques du service, accessibles à l’administration du site. Notre base de données n’enregistre que la date de la demande, son résultat et votre compte, pour appliquer la limite gratuite.</li>
          <li>Audience : nous comptons les visites sans vous identifier. Avec votre accord, nous mesurons aussi les clics.</li>
        </ul>
      </section>
      <section><h2>Destinataires</h2><p>Les données sont accessibles à l’administration du site et aux prestataires techniques nécessaires. La liste nominative des prestataires et les éventuels transferts hors de l’Espace économique européen sont à compléter.</p></section>
      <section><h2>Durées de conservation</h2><p>Les durées par catégorie de données sont à fixer avant l’ouverture, notamment pour les pièces comptables.</p></section>
      <section><h2>Vos droits</h2><p>Vous pouvez demander l’accès, la rectification, l’effacement, la limitation ou la portabilité de vos données, et vous opposer à certains traitements. Exportez vos données depuis <Link to="/compte/profil" className="text-primary underline">votre profil</Link> ou <Link to="/contact" search={{ sujet: "donnees" }} className="text-primary underline">écrivez-nous</Link>. Vous pouvez aussi saisir l’autorité de protection des données de votre pays.</p></section>
    </LegalPage>
  );
}
