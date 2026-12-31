import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Notice, PageTitle, QueryView } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatPrice } from "@/lib/format";
import { BadgeEuro, PackageCheck, ShoppingBag, Users, Store, Mail } from "lucide-react";
import {
  Activity,
  ArrowRight,
  BadgeEuro,
  BookOpenText,
  Boxes,
  CircleAlert,
  FilePlus2,
  MessageSquareText,
  PackageCheck,
  ShoppingBag,
  UsersRound,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Notice, PageTitle, Pill, QueryView, StatusPill } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { formatDateTime, formatPrice } from "@/lib/format";

type AdminStats = {
  revenue_cents: number;
  paid_orders: number;
  test_orders: number;
  pending_orders: number;
  approved_products: number;
  demo_products: number;
  pending_products: number;
  pending_applications: number;
  users: number;
  sellers: number;
  open_messages: number;
  payment_issues: number;
};

function readStats(value: Json): AdminStats {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Les statistiques d’administration ont un format invalide.");
  }
  const stat = (key: keyof AdminStats) => {
    const item = value[key];
    if (typeof item !== "number" || !Number.isFinite(item)) {
      throw new Error(`La statistique « ${key} » est indisponible.`);
    }
    return item;
  };
  return {
    revenue_cents: stat("revenue_cents"),
    paid_orders: stat("paid_orders"),
    test_orders: stat("test_orders"),
    pending_orders: stat("pending_orders"),
    approved_products: stat("approved_products"),
    demo_products: stat("demo_products"),
    pending_products: stat("pending_products"),
    pending_applications: stat("pending_applications"),
    users: stat("users"),
    sellers: stat("sellers"),
    open_messages: stat("open_messages"),
    payment_issues: stat("payment_issues"),
  };
}

export const Route = createFileRoute("/_authenticated/admin/")({ component: Dashboard });

function Dashboard() {
  const query = useQuery({
    queryKey: ["admin", "overview"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_stats");
      if (error) throw error;
      return (data ?? {}) as Record<string, number>;
      const [statsResult, productsResult, guidesResult, activityResult] = await Promise.all([
        supabase.rpc("admin_stats"),
        supabase
          .from("products")
          .select("id, title, status, created_at", { count: "exact" })
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("guides")
          .select("id, title, is_published, updated_at", { count: "exact" })
          .order("updated_at", { ascending: false })
          .limit(5),
        supabase
          .from("audit_logs")
          .select("id, action, entity, created_at")
          .order("created_at", { ascending: false })
          .limit(6),
      ]);
      if (statsResult.error) throw statsResult.error;
      if (productsResult.error) throw productsResult.error;
      if (guidesResult.error) throw guidesResult.error;
      if (activityResult.error) throw activityResult.error;
      if (statsResult.data === null)
        throw new Error("Les statistiques d’administration sont indisponibles.");
      if (productsResult.count === null || guidesResult.count === null) {
        throw new Error("Le nombre de contenus est indisponible.");
      }

      return {
        stats: readStats(statsResult.data),
        products: productsResult.data,
        productsCount: productsResult.count,
        guides: guidesResult.data,
        guidesCount: guidesResult.count,
        activity: activityResult.data,
      };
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
                    label="Commandes en attente"
                    value={s["pending_orders"] ?? 0}
                    detail={`${s["test_orders"] ?? 0} commandes de test au total`}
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
    <div className="space-y-8">
      <PageTitle
        title="Vue générale"
        intro="Un aperçu actualisé de l’activité de la plateforme."
        action={
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
          >
            Actualiser
          </Button>
        }
      />
      <QueryView query={query}>
        {({ stats, products, productsCount, guides, guidesCount, activity }) => (
          <div className="space-y-8">
            {(stats.pending_applications > 0 || stats.pending_products > 0) && (
              <Notice tone="warning">
                {stats.pending_applications} demande(s) vendeur et {stats.pending_products}{" "}
                produit(s) à examiner.{" "}
                <Link to="/admin/demandes" className="font-semibold underline">
                  Examiner les demandes
                </Link>
              </Notice>
            )}
            {stats.payment_issues > 0 && (
              <Notice tone="warning">
                {stats.payment_issues} événement(s) de paiement nécessitent une vérification.{" "}
                <Link to="/admin/journaux" className="font-semibold underline">
                  Consulter les journaux
                </Link>
              </Notice>
            )}

            <section
              aria-label="Indicateurs clés"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              <Metric
                label="Revenus encaissés"
                value={formatPrice(stats.revenue_cents)}
                detail={`${stats.paid_orders} commande(s) payée(s), hors tests`}
                icon={BadgeEuro}
                href="/admin/commandes"
              />
              <Metric
                label="Utilisateurs"
                value={stats.users.toLocaleString("fr-BE")}
                detail="Comptes enregistrés"
                icon={UsersRound}
                href="/admin/utilisateurs"
              />
              <Metric
                label="Produits"
                value={productsCount.toLocaleString("fr-BE")}
                detail={`${stats.approved_products} publié(s) · ${stats.pending_products} à examiner`}
                icon={ShoppingBag}
                href="/admin/produits"
              />
              <Metric
                label="Vendeurs actifs"
                value={stats.sellers.toLocaleString("fr-BE")}
                detail={`${stats.pending_applications} demande(s) en attente`}
                icon={Boxes}
                href="/admin/vendeurs"
              />
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="À suivre">
              <CompactMetric
                label="Commandes en attente"
                value={stats.pending_orders}
                icon={PackageCheck}
                href="/admin/commandes"
              />
              <CompactMetric
                label="Produits de démonstration"
                value={stats.demo_products}
                icon={ShoppingBag}
                href="/admin/produits"
              />
              <CompactMetric
                label="Messages à traiter"
                value={stats.open_messages}
                icon={MessageSquareText}
                href="/admin/messages"
              />
              <CompactMetric
                label="Guides"
                value={guidesCount}
                icon={BookOpenText}
                href="/admin/guides"
              />
            </section>

            <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
              <Card className="overflow-hidden rounded-2xl shadow-sm">
                <div className="flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="font-bold">Produits récemment ajoutés</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Dernières fiches créées sur la plateforme
                    </p>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/admin/produits">
                      Tout voir <ArrowRight />
                    </Link>
                  </Button>
                </div>
                {products.length ? (
                  <ul className="divide-y">
                    {products.map((product) => (
                      <li
                        key={product.id}
                        className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6"
                      >
                        <div className="min-w-0">
                          <Link
                            to="/admin/produits/$id"
                            params={{ id: product.id }}
                            className="block truncate text-sm font-semibold hover:text-primary"
                          >
                            {product.title}
                          </Link>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatDateTime(product.created_at)}
                          </p>
                        </div>
                        <StatusPill status={product.status} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                    Aucun produit enregistré.
                  </p>
                )}
              </Card>

              <Card className="overflow-hidden rounded-2xl shadow-sm">
                <div className="flex items-center justify-between gap-4 border-b px-5 py-4 sm:px-6">
                  <div>
                    <h2 className="font-bold">Publications récentes</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Guides et activité administrateur
                    </p>
                  </div>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/admin/guides">
                      Gérer <ArrowRight />
                    </Link>
                  </Button>
                </div>
                <div className="divide-y">
                  {guides.slice(0, 3).map((guide) => (
                    <div
                      key={guide.id}
                      className="flex items-center justify-between gap-3 px-5 py-3.5 sm:px-6"
                    >
                      <div className="min-w-0">
                        <Link
                          to="/admin/guides/$id"
                          params={{ id: guide.id }}
                          className="block truncate text-sm font-semibold hover:text-primary"
                        >
                          {guide.title}
                        </Link>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Modifié le {formatDateTime(guide.updated_at)}
                        </p>
                      </div>
                      <Pill tone={guide.is_published ? "success" : "neutral"}>
                        {guide.is_published ? "Publié" : "Brouillon"}
                      </Pill>
                    </div>
                  ))}
                  {guides.length === 0 && (
                    <p className="px-6 py-6 text-sm text-muted-foreground">
                      Aucun guide enregistré.
                    </p>
                  )}
                  {activity.map((entry) => (
                    <div key={entry.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
                        <Activity className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {entry.action} · {entry.entity}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {formatDateTime(entry.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                  {activity.length === 0 && guides.length === 0 && (
                    <p className="px-6 py-4 text-sm text-muted-foreground">
                      Aucune activité enregistrée.
                    </p>
                  )}
                </div>
              </Card>
            </div>

            <section aria-labelledby="admin-shortcuts">
              <div className="mb-3 flex items-center gap-2">
                <CircleAlert className="size-4 text-primary" aria-hidden="true" />
                <h2 id="admin-shortcuts" className="font-bold">
                  Accès rapides
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link to="/admin/produits/$id" params={{ id: "nouveau" }}>
                    <FilePlus2 /> Ajouter un produit
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/admin/guides/$id" params={{ id: "nouveau" }}>
                    <BookOpenText /> Rédiger un guide
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link to="/admin/messages">
                    <MessageSquareText /> Traiter les messages
                  </Link>
                </Button>
              </div>
            </section>

            <p className="text-xs text-muted-foreground">
              Les indicateurs de visites et de téléchargements ne sont pas affichés : aucune mesure
              de trafic n’est actuellement enregistrée dans les données disponibles.
            </p>
          </div>
        )}
      </QueryView>
    </div>
  );
}

function Metric({
  label,
  value,
  detail,
  icon: Icon,
  href,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof UsersRound;
  href: "/admin/commandes" | "/admin/utilisateurs" | "/admin/produits" | "/admin/vendeurs";
}) {
  return (
    <Link
      to={href}
      className="group rounded-2xl focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
    >
      <Card className="h-full rounded-2xl p-5 shadow-sm transition-all group-hover:-translate-y-0.5 group-hover:border-primary/30 group-hover:shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-muted-foreground">{label}</p>
            <p className="mt-3 truncate text-2xl font-extrabold tabular-nums">{value}</p>
          </div>
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
            <Icon className="size-5" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{detail}</p>
      </Card>
    </Link>
  );
}

function CompactMetric({
  label,
  value,
  icon: Icon,
  href,
}: {
  label: string;
  value: number;
  icon: typeof UsersRound;
  href: "/admin/commandes" | "/admin/produits" | "/admin/messages" | "/admin/guides";
}) {
  return (
    <Link
      to={href}
      className="flex items-center gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/30 hover:bg-accent/40"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-muted-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs text-muted-foreground">{label}</span>
        <span className="mt-0.5 block font-bold tabular-nums">{value.toLocaleString("fr-BE")}</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
    </Link>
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
