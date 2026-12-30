import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Confirm } from "@/components/site/confirm";
import { PagedList, Row } from "@/components/site/paged-list";
import { PageTitle, Pill } from "@/components/site/ui";
import { useAction, usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

const ROLES: Record<string, string> = { admin: "Administrateur", seller: "Vendeur", customer: "Client" };
export const Route = createFileRoute("/_authenticated/admin/utilisateurs")({ component: Users });
function Users() {
  const [q, setQ] = useState("");
  const list = usePaged(["admin", "users", q], async (a, b) => {
    let query = supabase.from("profiles").select("id, email, display_name, created_at", { count: "exact" });
    if (q.trim()) query = query.ilike("email", `%${q.trim().replace(/[%_\\]/g, "")}%`);
    const res = await query.order("created_at", { ascending: false }).order("id").range(a, b);
    if (res.error) return { data: null, error: res.error, count: null };
    const roles = await supabase.from("user_roles").select("user_id, role").in("user_id", res.data.map((u) => u.id));
    return { data: res.data.map((u) => ({ ...u, roles: (roles.data ?? []).filter((r) => r.user_id === u.id).map((r) => r.role) })), error: roles.error, count: res.count };
  });
  const set = useAction((v: { id: string; grant: boolean }) => supabase.rpc("set_admin_role", { _user_id: v.id, _grant: v.grant }), "Droits mis à jour");
  return (
    <>
      <PageTitle title="Utilisateurs" />
      <Input className="my-6 max-w-sm" type="search" aria-label="Rechercher par e-mail" placeholder="E-mail" value={q} onChange={(e) => setQ(e.target.value)} />
      <PagedList list={list} empty="Aucun utilisateur">
        {(u) => {
          const admin = u.roles.includes("admin");
          return <Row main={u.email} sub={`${u.display_name || "Sans nom"} · inscrit le ${formatDate(u.created_at)}`} aside={
            <>{u.roles.map((r) => <Pill key={r} tone={r === "admin" ? "info" : "neutral"}>{ROLES[r]}</Pill>)}
              <Confirm title={admin ? "Retirer les droits d’administration ?" : "Donner tous les droits d’administration ?"} text={admin ? "Cette personne n’aura plus accès à l’administration." : "Cette personne pourra gérer les produits, les commandes et les données des clients."} action="Confirmer" onConfirm={() => set.mutate({ id: u.id, grant: !admin })} trigger={<Button variant="outline" size="sm">{admin ? "Retirer admin" : "Nommer admin"}</Button>} /></>
          } />;
        }}
      </PagedList>
    </>
  );
}
