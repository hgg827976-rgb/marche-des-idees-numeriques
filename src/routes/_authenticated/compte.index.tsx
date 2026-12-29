import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Empty, PageTitle, QueryView, StatusPill } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatPrice } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/compte/")({ component: Orders });
function Orders() {
  const { userId } = Route.useRouteContext();
  const query = useQuery({
    queryKey: ["orders", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("orders").select("id, order_number, status, is_test, total_cents, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return data;
    },
  });
  return (
    <>
      <PageTitle title="Mes commandes" />
      <div className="mt-6">
        <QueryView query={query}>
          {(rows) =>
            rows.length === 0 ? <Empty title="Aucune commande">Vos commandes apparaîtront ici.</Empty> : (
              <ul className="divide-y border-y">
                {rows.map((o) => (
                  <li key={o.id}>
                    <Link to="/compte/commandes/$id" params={{ id: o.id }} className="flex flex-wrap items-center justify-between gap-3 py-5 hover:text-primary">
                      <span className="font-bold">N° {o.order_number}{o.is_test ? " · test" : ""}</span>
                      <span className="text-sm">{formatDate(o.created_at)}</span>
                      <StatusPill status={o.status} />
                      <span className="tabular-nums">{formatPrice(o.total_cents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryView>
      </div>
    </>
  );
}
