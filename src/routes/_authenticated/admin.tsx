import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const NAV = [
  { to: "/admin", label: "Tableau de bord" },
  { to: "/admin/articles", label: "Articles" },
  { to: "/admin/studio-ia", label: "Studio IA" },
  { to: "/admin/produits", label: "Produits" },
  { to: "/admin/categories", label: "Catégories" },
  { to: "/admin/commandes", label: "Commandes" },
  { to: "/admin/demandes", label: "Demandes" },
  { to: "/admin/vendeurs", label: "Vendeurs" },
  { to: "/admin/utilisateurs", label: "Utilisateurs" },
  { to: "/admin/coupons", label: "Coupons" },
  { to: "/admin/messages", label: "Messages" },
  { to: "/admin/guides", label: "Guides" },
  { to: "/admin/journaux", label: "Journaux" },
  { to: "/admin/github", label: "GitHub" },
  { to: "/admin/parametres", label: "Paramètres" },
] as const;

export const Route = createFileRoute("/_authenticated/admin")({
  // Confort d'affichage : chaque lecture et écriture est aussi contrôlée en base.
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!data) throw redirect({ to: "/compte" });
  },
  head: () => ({ meta: [{ title: "Administration | DigitalMarket" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <div className="shell grid gap-8 py-8 lg:grid-cols-[12rem_minmax(0,1fr)]">
      <nav aria-label="Administration" className="flex gap-1 overflow-x-auto border-b pb-2 lg:flex-col lg:border-0">
        {NAV.map((n) => (
          <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/admin" }} className="shrink-0 rounded-md px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-secondary" activeProps={{ className: "bg-accent text-foreground font-bold" }}>{n.label}</Link>
        ))}
      </nav>
      <div className="min-w-0"><Outlet /></div>
    </div>
  ),
});
