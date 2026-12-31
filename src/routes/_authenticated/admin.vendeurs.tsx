import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Confirm } from "@/components/site/confirm";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, Notice, PageTitle, StatusPill } from "@/components/site/ui";
import { useAction, usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { countryLabel, STATUS } from "@/lib/format";
import { sanitizeAdminSearch } from "@/lib/admin-search";

export const Route = createFileRoute("/_authenticated/admin/vendeurs")({ component: Sellers });
function Sellers() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("tous");
  const list = usePaged(["admin", "sellers", q, status], (a, b) => {
    let query = supabase
      .from("sellers")
      .select("id, display_name, country, status, profiles(email)", { count: "exact" });
    const search = sanitizeAdminSearch(q);
    if (search) query = query.ilike("display_name", `%${search}%`);
    if (status !== "tous") query = query.eq("status", status as "active" | "suspended");
    return query.order("created_at", { ascending: false }).order("id").range(a, b);
  });
  const set = useAction(
    (v: { id: string; status: "active" | "suspended" }) =>
      supabase.rpc("set_seller_status", { _seller_id: v.id, _status: v.status }),
    "Vendeur mis à jour",
  );
  return (
    <>
      <PageTitle title="Vendeurs" />
      <div className="my-6">
        <Notice>
          Les ventes et les versements aux vendeurs sont fermés. Leur ouverture demande la
          configuration des comptes et des obligations légales.
        </Notice>
      </div>
      <div className="my-6 grid gap-3 sm:grid-cols-[1fr_12rem]">
        <Input
          type="search"
          aria-label="Rechercher une boutique"
          placeholder="Nom de boutique"
          maxLength={120}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Choice
          label="Statut vendeur"
          value={status}
          onChange={setStatus}
          options={[
            { value: "tous", label: "Tous les statuts" },
            ...["active", "suspended"].map((s) => ({ value: s, label: STATUS[s]?.label ?? s })),
          ]}
        />
      </div>
      <PagedList list={list} empty="Aucun vendeur approuvé">
        {(s) => (
          <Row
            main={s.display_name}
            sub={`${s.profiles?.email ?? ""} · ${countryLabel(s.country)}`}
            aside={
              <>
                <StatusPill status={s.status} />
                {s.status === "active" ? (
                  <Confirm
                    title={`Suspendre ${s.display_name} ?`}
                    text="Ses produits en ligne seront archivés et son espace sera bloqué."
                    action="Suspendre"
                    onConfirm={() => set.mutate({ id: s.id, status: "suspended" })}
                    trigger={
                      <Button variant="outline" size="sm">
                        Suspendre
                      </Button>
                    }
                  />
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={set.isPending}
                    onClick={() => set.mutate({ id: s.id, status: "active" })}
                  >
                    Réactiver
                  </Button>
                )}
              </>
            }
          />
        )}
      </PagedList>
    </>
  );
}
