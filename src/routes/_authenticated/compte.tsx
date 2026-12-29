import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
const TABS = [
  { to: "/compte", label: "Commandes" },
  { to: "/compte/bibliotheque", label: "Bibliothèque" },
  { to: "/compte/profil", label: "Profil" },
] as const;
export const Route = createFileRoute("/_authenticated/compte")({
  head: () => ({ meta: [{ title: "Mon compte | DigitalMarket" }, { name: "robots", content: "noindex" }] }),
  component: () => (
    <div className="shell max-w-5xl py-10">
      <nav aria-label="Mon compte" className="mb-8 flex gap-6 overflow-x-auto border-b">
        {TABS.map((t) => (
          <Link key={t.to} to={t.to} activeOptions={{ exact: true }} className="py-3 font-semibold text-muted-foreground" activeProps={{ className: "border-b-2 border-primary text-foreground" }}>
            {t.label}
          </Link>
        ))}
      </nav>
      <Outlet />
    </div>
  ),
});
