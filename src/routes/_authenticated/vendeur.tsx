import { createFileRoute, Outlet } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/vendeur")({
  head: () => ({ meta: [{ title: "Espace vendeur | DigitalMarket" }, { name: "robots", content: "noindex" }] }),
  component: () => <div className="shell max-w-3xl py-10"><Outlet /></div>,
});
