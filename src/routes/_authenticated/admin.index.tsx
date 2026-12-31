import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Notice, PageTitle, QueryView } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/format";
import { BadgeEuro, PackageCheck, ShoppingBag, Users, Store, Mail } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/")({ component: Dashboard });
function Dashboard() {
  const query = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_stats");
      if (error) throw error;
      return (data ?? {}) as Record<string, number>;
    },
  });
  return (
    <>
      <PageTitle title="Tableau de bord" />
      <div className="mt-8">
        <QueryView query={query}>
          {(data) => {
            const s = data as Record<string, number>;
            return (
              <div className="space-y-8">
                {(s["pending_applications"] ?? 0) + (s["pending_products"] ?? 0) > 0 && (
                  <Notice tone="warning">
                    {s["pending_applications"]} demande(s) vendeur et {s["pending_products"]}{" "}
                    produit(s) à examiner.{" "}
                    <Link to="/admin/demandes" className="font-semibold underline">
                      Examiner
                    </Link>
                  </Notice>
                )}
                {(s["payment_issues"] ?? 0) > 0 && (
                  <Notice tone="warning">
                    {s["payment_issues"]} événement(s) de paiement à vérifier.{" "}
                    <Link to="/admin/journaux" className="font-semibold underline">
                      Voir les journaux
                    </Link>
                  </Notice>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <DashboardStat
                    icon={BadgeEuro}
                    label="Ventes réelles"
                    value={formatPrice(s["revenue_cents"] ?? 0)}
                    detail={`${s["paid_orders"] ?? 0} commandes payées`}
                  />
                  <DashboardStat
                    icon={ShoppingBag}
                    label="Commandes"
                    value={(s["paid_orders"] ?? 0) + (s["pending_orders"] ?? 0)}
                    detail={`${s["pending_orders"] ?? 0} en attente`}
                  />
                  <DashboardStat
                    icon={PackageCheck}
                    label="Produits en ligne"
                    value={s["approved_products"] ?? 0}
                    detail={`${s["demo_products"] ?? 0} démos à remplacer`}
                  />
                  <DashboardStat
                    icon={Users}
                    label="Comptes"
                    value={s["users"] ?? 0}
                    detail="Profils enregistrés"
                  />
                  <DashboardStat
                    icon={Store}
                    label="Vendeurs actifs"
                    value={s["sellers"] ?? 0}
                    detail="Accès vendeur approuvé"
                  />
                  <DashboardStat
                    icon={Mail}
                    label="Messages"
                    value={s["open_messages"] ?? 0}
                    detail="Demandes à traiter"
                  />
                </div>
              </div>
            );
          }}
        </QueryView>
      </div>
    </>
  );
}

function DashboardStat({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof BadgeEuro;
  label: string;
  value: ReactNode;
  detail: string;
}) {
  return (
    <div className="surface-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-extrabold tabular-nums">{value}</p>
        </div>
        <span className="grid size-10 place-items-center rounded-lg bg-accent text-primary">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">{detail}</p>
    </div>
  );
}
