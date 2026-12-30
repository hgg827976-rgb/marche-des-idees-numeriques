import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Empty, Notice, PageTitle, QueryView, StatusPill } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { countryLabel, formatDateTime, errorMessage, formatPrice, UserError } from "@/lib/format";
import { startCheckout } from "@/lib/payment.functions";
import { meQuery, settingsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/compte/commandes/$id")({
  validateSearch: z.object({ paiement: z.string().optional().catch(undefined) }),
  component: Order,
});
function Order() {
  const { id } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const { paiement } = Route.useSearch();
  const { data: me } = useQuery(meQuery);
  const { data: settings } = useQuery(settingsQuery);
  const checkout = useServerFn(startCheckout);
  const mode = settings?.["payment_mode"];
  const canPay = mode === "live" || (mode === "test" && me?.isAdmin);
  const pay = useMutation({
    mutationFn: async () => {
      const res = await checkout({ data: { orderId: id } });
      if (!res.ok) throw new UserError(res.error);
      window.location.assign(res.url);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const query = useQuery({
    // Au retour du paiement, on attend la confirmation reçue côté serveur.
    refetchInterval: (q) => (paiement && q.state.data?.status === "pending" && q.state.dataUpdateCount < 30 ? 3000 : false),
    queryKey: ["orders", userId, id],
    queryFn: async () => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { data, error } = await supabase.from("orders").select("*, order_items(id, title, format, unit_price_cents)").eq("id", id).eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return (
    <QueryView query={query}>
      {(o) => !o ? <Empty title="Commande introuvable" /> : (
        <>
          <PageTitle title={`Commande n° ${o.order_number}`} action={<StatusPill status={o.status} />} />
          {o.status === "pending" && <div className="mt-6"><Notice tone="warning">Aucun paiement n’est confirmé. Aucun fichier n’est accessible tant que la commande n’est pas payée.{paiement && " Nous attendons la confirmation du paiement."}</Notice></div>}
          {o.status === "pending" && canPay && !paiement && <Button className="mt-4" size="lg" disabled={pay.isPending} onClick={() => pay.mutate()}>{o.is_test ? "Payer (mode test)" : "Payer"}</Button>}
          <ul className="mt-6 divide-y border-y">
            {o.order_items.map((i) => <li key={i.id} className="flex justify-between gap-4 py-4"><span>{i.title} ({i.format})</span><span className="tabular-nums">{formatPrice(i.unit_price_cents)}</span></li>)}
          </ul>
          <p className="mt-4 text-right text-lg font-bold">Total : {formatPrice(o.total_cents)}</p>
          <p className="mt-6 text-sm text-muted-foreground">Pays : {countryLabel(o.billing_country)}. Accords donnés le {formatDateTime(o.immediate_supply_consent_at)}.</p>
        </>
      )}
    </QueryView>
  );
}
