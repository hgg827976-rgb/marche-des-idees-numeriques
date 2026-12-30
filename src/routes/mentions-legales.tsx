import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LegalPage, Todo } from "@/components/site/legal";
import { RouteError } from "@/components/site/ui";
import { settingsQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/mentions-legales")({
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQuery),
  head: () => pageHead("Mentions légales", "Identité de l’éditeur de DigitalMarket et informations légales du site.", { path: "/mentions-legales" }),
  errorComponent: RouteError,
  notFoundComponent: () => null,
  component: Page,
});

function Page() {
  const { data: s } = useSuspenseQuery(settingsQuery);
  return (
    <LegalPage title="Mentions légales" warn="Les informations de l’éditeur doivent être complétées et vérifiées avant l’ouverture des ventes.">
      <section><h2>Éditeur du site</h2>
        <ul>
          <li>Dénomination : <Todo v={s["company_name"]} /></li>
          <li>Forme juridique : <Todo v={s["company_legal_form"]} /></li>
          <li>Adresse : <Todo v={s["company_address"]} /></li>
          <li>Numéro d’entreprise : <Todo v={s["company_number"]} /></li>
          <li>Numéro de TVA : <Todo v={s["vat_number"]} /></li>
          <li>E-mail : <Todo v={s["contact_email"]} /></li>
          <li>Responsable de la publication : <Todo v={s["publication_director"]} /></li>
        </ul>
      </section>
      <section><h2>Hébergement</h2><p>Le site est conçu et hébergé avec la plateforme Lovable. Les coordonnées complètes de l’hébergeur sont à ajouter ici avant la publication.</p></section>
      <section><h2>Propriété intellectuelle</h2><p>Les textes, visuels et fichiers proposés sur le site sont protégés. Leur utilisation est limitée aux droits indiqués sur chaque fiche produit.</p></section>
      <section><h2>Règlement des litiges</h2><p>Médiateur ou organisme compétent : <Todo v={s["mediator"]} /></p></section>
    </LegalPage>
  );
}
