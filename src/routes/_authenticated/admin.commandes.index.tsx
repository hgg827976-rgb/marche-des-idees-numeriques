import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, PageTitle, Pill, StatusPill } from "@/components/site/ui";
import { usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { formatDateTime, formatPrice, STATUS } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/commandes/")({ component: Orders });
function Orders() {
  const [status, setStatus] = useState("tous");
  const list = usePaged(["admin", "orders", status], (from, to) => {
    let q = supabase.from("orders").select("id, order_number, email, status, is_test, total_cents, created_at", { count: "exact" });
    if (status !== "tous") q = q.eq("status", status as Tables<"orders">["status"]);
    return q.order("created_at", { ascending: false }).order("id").range(from, to);
  });
  return (
    <>
      <PageTitle title="Commandes" />
      <div className="my-6 max-w-48"><Choice label="Statut" value={status} onChange={setStatus} options={[{ value: "tous", label: "Tous statuts" }, ...["pending", "paid", "failed", "refunded"].map((s) => ({ value: s, label: STATUS[s]?.label ?? s }))]} /></div>
      <PagedList list={list} empty="Aucune commande">
        {(o) => <Row main={<Link to="/admin/commandes/$id" params={{ id: o.id }} className="hover:text-primary">N° {o.order_number} · {formatPrice(o.total_cents)}</Link>} sub={`${o.email} · ${formatDateTime(o.created_at)}`} aside={<>{o.is_test && <Pill>Test</Pill>}<StatusPill status={o.status} /></>} />}
      </PagedList>
    </>
  );
}
