import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Notice, PageTitle, QueryView, Stat } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/")({ component: Dashboard });
function Dashboard() {
  const query = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_stats");
      if (error) throw error;
      return data as Record<string, number>;
    },
  });
  return (
    <>
      <PageTitle title="Tableau de bord" />
      <div className="mt-8">
        <QueryView query={query}>
          {(s) => (
            <div className="space-y-8">
              {(s["pending_applications"] ?? 0) + (s["pending_products"] ?? 0) > 0 && (
                <Notice tone="warning">{s["pending_applications"]} demande(s) vendeur et {s["pending_products"]} produit(s) à examiner. <Link to="/admin/demandes" className="font-semibold underline">Examiner</Link></Notice>
              )}
              {(s["payment_issues"] ?? 0) > 0 && <Notice tone="warning">{s["payment_issues"]} événement(s) de paiement à vérifier. <Link to="/admin/journaux" className="font-semibold underline">Voir les journaux</Link></Notice>}
              <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-3">
                <Stat label="Ventes encaissées, hors tests" value={formatPrice(s["revenue_cents"] ?? 0)} />
                <Stat label="Commandes payées, hors tests" value={s["paid_orders"]} />
                <Stat label="Commandes de test" value={s["test_orders"]} />
                <Stat label="Commandes en attente" value={s["pending_orders"]} />
                <Stat label="Produits en ligne" value={s["approved_products"]} />
                <Stat label="Dont démos à remplacer" value={s["demo_products"]} />
                <Stat label="Comptes" value={s["users"]} />
                <Stat label="Vendeurs actifs" value={s["sellers"]} />
                <Stat label="Messages à traiter" value={s["open_messages"]} />
              </div>
            </div>
          )}
        </QueryView>
      </div>
    </>
  );
}
