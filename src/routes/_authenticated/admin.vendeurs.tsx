import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/site/confirm";
import { PagedList, Row } from "@/components/site/paged-list";
import { Notice, PageTitle, StatusPill } from "@/components/site/ui";
import { useAction, usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { countryLabel } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/vendeurs")({ component: Sellers });
function Sellers() {
  const list = usePaged(["admin", "sellers"], (a, b) => supabase.from("sellers").select("id, display_name, country, status, profiles(email)", { count: "exact" }).order("created_at", { ascending: false }).order("id").range(a, b));
  const set = useAction((v: { id: string; status: "active" | "suspended" }) => supabase.rpc("set_seller_status", { _seller_id: v.id, _status: v.status }), "Vendeur mis à jour");
  return (
    <>
      <PageTitle title="Vendeurs" />
      <div className="my-6"><Notice>Les ventes et les versements aux vendeurs sont fermés. Leur ouverture demande la configuration des comptes et des obligations légales.</Notice></div>
      <PagedList list={list} empty="Aucun vendeur approuvé">
        {(s) => (
          <Row main={s.display_name} sub={`${s.profiles?.email ?? ""} · ${countryLabel(s.country)}`} aside={
            <><StatusPill status={s.status} />
              {s.status === "active" ? <Confirm title={`Suspendre ${s.display_name} ?`} text="Ses produits en ligne seront archivés et son espace sera bloqué." action="Suspendre" onConfirm={() => set.mutate({ id: s.id, status: "suspended" })} trigger={<Button variant="outline" size="sm">Suspendre</Button>} />
                : <Button variant="outline" size="sm" disabled={set.isPending} onClick={() => set.mutate({ id: s.id, status: "active" })}>Réactiver</Button>}</>
          } />
        )}
      </PagedList>
    </>
  );
}
