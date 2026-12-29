import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Empty, Notice, PageTitle, QueryView, StatusPill } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { countryLabel, formatDateTime, formatPrice } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/compte/commandes/$id")({ component: Order });
function Order() {
  const { id } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const query = useQuery({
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
          {o.status === "pending" && <div className="mt-6"><Notice tone="warning">Aucun paiement n’a été encaissé. Aucun fichier n’est accessible tant que la commande n’est pas payée.</Notice></div>}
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
