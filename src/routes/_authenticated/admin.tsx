import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Package,
  Tags,
  ShoppingCart,
  Handshake,
  Users,
  Ticket,
  BookOpenText,
  Settings,
  ScrollText,
  MessageSquare,
  SearchCheck,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const NAV = [
  { to: "/admin", label: "Tableau de bord", icon: LayoutDashboard },
  { to: "/admin/produits", label: "Produits", icon: Package },
  { to: "/admin/categories", label: "Catégories", icon: Tags },
  { to: "/admin/commandes", label: "Commandes", icon: ShoppingCart },
  { to: "/admin/demandes", label: "Demandes", icon: Handshake },
  { to: "/admin/vendeurs", label: "Vendeurs", icon: Users },
  { to: "/admin/utilisateurs", label: "Utilisateurs", icon: Users },
  { to: "/admin/coupons", label: "Coupons", icon: Ticket },
  { to: "/admin/messages", label: "Messagerie", icon: MessageSquare },
  { to: "/admin/guides", label: "Articles", icon: BookOpenText },
  { to: "/admin/seo", label: "SEO des articles", icon: SearchCheck },
  { to: "/admin/journaux", label: "Journal", icon: ScrollText },
  { to: "/admin/parametres", label: "Paramètres", icon: Settings },
] as const;

export const Route = createFileRoute("/_authenticated/admin")({
  // Confort d'affichage : chaque lecture et écriture est aussi contrôlée en base.
  beforeLoad: async ({ context }: { context: { userId: string } }) => {
    const { data } = await supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!data) throw redirect({ to: "/compte" });
  },
  head: () => ({
    meta: [{ title: "Administration | DigitalMarket" }, { name: "robots", content: "noindex" }],
  }),
  component: () => (
    <div className="shell grid gap-5 py-5 md:py-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
      <nav aria-label="Administration" className="admin-nav">
        {NAV.map((n) => (
          <Link
            key={n.to}
            to={n.to}
            activeOptions={{ exact: n.to === "/admin" }}
            className="admin-nav-link"
            activeProps={{ className: "admin-nav-link-active" }}
          >
            <n.icon className="size-4 shrink-0" aria-hidden="true" />
            <span>{n.label}</span>
          </Link>
        ))}
      </nav>
      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  ),
});
