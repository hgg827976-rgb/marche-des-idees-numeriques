import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Row } from "@/components/site/paged-list";
import { Field, Notice, PageTitle, Pill, QueryView } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { getIntegrations } from "@/lib/payment.functions";

const FIELDS = [
  ["company_name", "Dénomination"], ["company_legal_form", "Forme juridique"], ["company_address", "Adresse"], ["company_number", "Numéro d’entreprise"],
  ["vat_number", "Numéro de TVA"], ["contact_email", "E-mail de contact"], ["publication_director", "Responsable de la publication"], ["mediator", "Médiateur ou organisme compétent"],
] as const;
export const Route = createFileRoute("/_authenticated/admin/parametres")({ component: Settings });
function Settings() {
  const load = useServerFn(getIntegrations);
  const query = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_settings").select("key, value");
      if (error) throw error;
      return Object.fromEntries(data.map((r) => [r.key, r.value])) as Record<string, string>;
    },
  });
  const stripe = useQuery({ queryKey: ["admin", "integrations"], queryFn: () => load() });
  const save = useAction(async (f: FormData) => {
    const res = await Promise.all(FIELDS.map(([k]) => supabase.from("platform_settings").update({ value: String(f.get(k)).trim() }).eq("key", k)));
    return { error: res.find((r) => r.error)?.error ?? null };
  }, "Informations enregistrées");
  const cvUsed = useQuery({
    queryKey: ["admin", "cv-used"],
    queryFn: async () => {
      const { count, error } = await supabase.from("cv_generations").select("id", { count: "exact", head: true }).neq("status", "released").gte("created_at", new Date(Date.now() - 30 * 86_400_000).toISOString());
      if (error) throw error;
      return count ?? 0;
    },
  });
  const saveCv = useAction(async (f: FormData) => supabase.from("platform_settings").update({ value: String(Number(f.get("cv_ai_monthly_limit"))) }).eq("key", "cv_ai_monthly_limit"), "Limite du générateur de CV enregistrée");
  const mode = useAction((m: string) => supabase.rpc("set_payment_mode", { _mode: m }), "Mode de paiement mis à jour");
  return (
    <div className="max-w-2xl">
      <PageTitle title="Paramètres" />
      <QueryView query={query}>
        {(s) => {
          const ready = stripe.data?.key === "test" && stripe.data.webhook;
          return (
            <div className="mt-8 space-y-12">
              <section>
                <h2 className="text-xl font-extrabold">Services</h2>
                <ul className="mt-4 divide-y border-y">
                  <li className="py-4"><Row main="Paiement Stripe" sub={s["payment_mode"] === "live" ? "Paiements réels ouverts." : s["payment_mode"] === "test" ? "Mode test ouvert, réservé aux administrateurs." : "Paiement fermé. Le mode test demande la clé secrète de test et le secret de notification de Stripe."} aside={
                    <><Pill tone={ready ? "success" : "warning"}>{stripe.data ? (stripe.data.key === "live" ? "Clé réelle" : ready ? "Clés de test présentes" : "Non configuré") : "Vérification…"}</Pill>
                      {s["payment_mode"] === "disabled" ? <Button size="sm" disabled={!ready || mode.isPending} onClick={() => mode.mutate("test")}>Ouvrir le mode test</Button> : <Button size="sm" variant="outline" disabled={mode.isPending} onClick={() => mode.mutate("disabled")}>Fermer le paiement</Button>}</>
                  } /></li>
                  <li className="py-4"><Row main="E-mails aux clients" sub="Confirmation de commande et rappel de panier. Un domaine vérifié est nécessaire." aside={<Pill tone="warning">Non configuré</Pill>} /></li>
                  <li className="py-4"><Row main="Ventes et versements des vendeurs" sub="Architecture prévue pour Stripe Connect, volontairement fermée." aside={<Pill>Fermé</Pill>} /></li>
                </ul>
              </section>
              <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); saveCv.mutate(new FormData(e.currentTarget)); }}>
                <h2 className="text-xl font-extrabold">Générateur de CV</h2>
                <p className="text-sm text-muted-foreground">Gratuit pour les visiteurs, mais chaque rédaction par IA utilise vos crédits Lovable. {cvUsed.data === undefined ? "" : `${cvUsed.data} rédaction${cvUsed.data > 1 ? "s" : ""} sur les 30 derniers jours.`}</p>
                <Field label="Rédactions par IA autorisées par mois, pour tout le site" hint="0 ferme la rédaction par IA. Le formulaire et le PDF restent disponibles.">{(id) => <Input id={id} name="cv_ai_monthly_limit" type="number" required min={0} max={100000} step={1} className="max-w-40" defaultValue={s["cv_ai_monthly_limit"]} />}</Field>
                <Button type="submit" disabled={saveCv.isPending}>Enregistrer la limite</Button>
              </form>
              <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
                <h2 className="text-xl font-extrabold">Informations légales</h2>
                <Notice tone="warning">Ces informations sont publiées sur les pages légales. Faites valider les textes, la TVA et la facturation pour chaque pays avant d’ouvrir les ventes.</Notice>
                {FIELDS.map(([k, l]) => <Field key={k} label={l}>{(id) => <Input id={id} name={k} maxLength={1000} defaultValue={s[k]} type={k === "contact_email" ? "email" : "text"} />}</Field>)}
                <Button type="submit" disabled={save.isPending}>Enregistrer</Button>
              </form>
            </div>
          );
        }}
      </QueryView>
    </div>
  );
}
