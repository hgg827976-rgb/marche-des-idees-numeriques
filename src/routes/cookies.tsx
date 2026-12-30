import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LegalPage, Todo } from "@/components/site/legal";
import { RouteError } from "@/components/site/ui";
import { openCookieSettings } from "@/components/site/cookie-banner";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/cookies")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => pageHead("Cookies et stockage local", "Ce que DigitalMarket enregistre dans votre navigateur et comment modifier vos choix."),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Page,
});

function Page() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  return (
    <LegalPage title="Cookies et stockage local" warn="Cette liste doit être vérifiée à chaque ajout d’un outil de mesure, de paiement ou de publicité.">
      <section><h2>Nécessaires</h2><p>Ces éléments font fonctionner le site : maintien de votre connexion, contenu du panier, sécurité de l’hébergement et mémorisation de vos choix.</p><p>La liste des produits récemment consultés est conservée dans le stockage local de votre navigateur jusqu’à son effacement manuel. Vous pouvez l’effacer depuis la section correspondante sur le site.</p></section>
      <section><h2>Mesure d’audience</h2><p>Nous comptons les visites sans vous identifier. Si vous l’acceptez, nous mesurons aussi les clics afin d’améliorer le site.</p></section>
      <section><h2>Publicité</h2><p>Aucun outil publicitaire n’est installé.</p></section>
      <section><h2>Modifier vos choix</h2><p>Vous pouvez changer d’avis à tout moment.</p><Button className="mt-4" onClick={openCookieSettings}>Paramètres des cookies</Button></section>
      <p>Pour l’usage de vos données, consultez la <Link to="/confidentialite" className="text-primary underline">politique de confidentialité</Link>. Contact : <Todo v={s["contact_email"]} /></p>
    </LegalPage>
  );
}
