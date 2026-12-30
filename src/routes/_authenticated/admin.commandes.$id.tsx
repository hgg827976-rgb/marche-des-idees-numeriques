import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/site/confirm";
import { Row } from "@/components/site/paged-list";
import { Empty, Notice, PageTitle, QueryView, StatusPill } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { countryLabel, formatDateTime, formatPrice } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/commandes/$id")({ component: Order });
function Order() {
  const { id } = Route.useParams();
  const query = useQuery({
    queryKey: ["admin", "order", id],
    queryFn: async () => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { data, error } = await supabase.from("orders").select("*, coupons(code), payment_events(id, event_type, result, created_at), order_items(id, title, format, unit_price_cents, download_entitlements(id, download_count, max_downloads, revoked_at))").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const close = useAction((_: null) => supabase.rpc("close_pending_order", { _order_id: id }), "Commande clôturée");
  const reset = useAction((e: string) => supabase.rpc("reset_downloads", { _entitlement_id: e }), "Téléchargements rétablis");
  return (
    <div className="max-w-3xl">
      <Link to="/admin/commandes" className="text-sm font-medium text-primary hover:underline">Toutes les commandes</Link>
      <QueryView query={query}>
        {(o) => !o ? <Empty title="Commande introuvable" /> : (
          <div className="mt-3 space-y-8">
            <PageTitle title={`Commande n° ${o.order_number}`} intro={`${o.email} · ${countryLabel(o.billing_country)} · ${formatDateTime(o.created_at)}`} action={<StatusPill status={o.status} />} />
            {o.is_test && <Notice>Commande de test : elle n’est pas comptée dans les ventes.</Notice>}
            <ul className="divide-y border-y">
              {o.order_items.map((i) => {
                const e = i.download_entitlements;
                return <li key={i.id} className="py-4"><Row main={`${i.title} (${i.format})`} sub={`${formatPrice(i.unit_price_cents)} · ${!e ? "Accès non ouvert" : e.revoked_at ? "Accès retiré" : `${e.download_count}/${e.max_downloads} téléchargements`}`} aside={e && !e.revoked_at && e.download_count > 0 && <Button variant="outline" size="sm" disabled={reset.isPending} onClick={() => reset.mutate(e.id)}>Rétablir les téléchargements</Button>} /></li>;
              })}
            </ul>
            <p className="text-right font-bold">{o.discount_cents > 0 && <span className="mr-3 font-normal">Remise {o.coupons?.code} : −{formatPrice(o.discount_cents)}</span>}Total : {formatPrice(o.total_cents)}</p>
            <section className="text-sm"><h2 className="text-xl font-extrabold">Accords du client</h2><p className="mt-2">Conditions de vente : {formatDateTime(o.terms_accepted_at)}</p><p>Fourniture immédiate : {formatDateTime(o.immediate_supply_consent_at)}</p><p>Perte du droit de rétractation : {formatDateTime(o.withdrawal_waiver_ack_at)}</p></section>
            <section className="text-sm"><h2 className="text-xl font-extrabold">Paiement</h2>{o.payment_events.length === 0 ? <p className="mt-2">Aucun événement de paiement reçu.</p> : <ul className="mt-2">{o.payment_events.map((e) => <li key={e.id} className="break-words">{formatDateTime(e.created_at)} · {e.event_type} · {e.result}</li>)}</ul>}<p className="mt-2 text-muted-foreground">Un remboursement se fait dans Stripe. Le statut et les accès sont ensuite mis à jour automatiquement.</p></section>
            {o.status === "pending" && <Confirm title="Clôturer cette commande ?" text="Elle passera au statut « échouée ». Aucun accès n’est ouvert." action="Clôturer" onConfirm={() => close.mutate(null)} trigger={<Button variant="outline">Clôturer la commande</Button>} />}
          </div>
        )}
      </QueryView>
    </div>
  );
}
