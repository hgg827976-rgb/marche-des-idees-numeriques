import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, PageTitle } from "@/components/site/ui";
import { usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/format";

const TABS = [
  { value: "audit", label: "Actions sur la plateforme" },
  { value: "paiements", label: "Événements de paiement" },
  { value: "telechargements", label: "Téléchargements" },
  { value: "emails", label: "E-mails" },
];
const RESULT: Record<string, string> = { applied: "Appliqué", ignored: "Ignoré", amount_mismatch: "Montant différent : à vérifier", order_not_found: "Commande introuvable", partial_refund: "Remboursement partiel : à vérifier", not_configured: "Non envoyé : e-mails non configurés", ok: "Lien délivré", limit_reached: "Limite atteinte", not_paid: "Commande non payée", revoked: "Accès retiré", expired: "Accès expiré", no_file: "Fichier absent" };
const ACTION: Record<string, string> = { insert: "Création", update: "Modification", delete: "Suppression", reset: "Rétablissement" };

export const Route = createFileRoute("/_authenticated/admin/journaux")({ component: Logs });
function Logs() {
  const [tab, setTab] = useState("audit");
  const list = usePaged(["admin", "logs", tab], async (a, b) => {
    const opt = { count: "exact" } as const;
    const down = { ascending: false } as const;
    if (tab === "paiements") {
      const r = await supabase.from("payment_events").select("id, created_at, event_type, result, orders(order_number)", opt).order("created_at", down).order("id").range(a, b);
      return { ...r, data: (r.data ?? []).map((x) => ({ id: x.id, at: x.created_at, main: RESULT[x.result] ?? x.result, sub: `${x.event_type} · commande ${x.orders?.order_number ?? "inconnue"}` })) };
    }
    if (tab === "telechargements") {
      const r = await supabase.from("download_logs").select("id, created_at, outcome, download_entitlements(products(title))", opt).order("created_at", down).order("id").range(a, b);
      return { ...r, data: (r.data ?? []).map((x) => ({ id: x.id, at: x.created_at, main: RESULT[x.outcome] ?? x.outcome, sub: x.download_entitlements?.products?.title ?? "" })) };
    }
    if (tab === "emails") {
      const r = await supabase.from("email_outbox").select("id, created_at, kind, recipient, status", opt).order("created_at", down).order("id").range(a, b);
      return { ...r, data: (r.data ?? []).map((x) => ({ id: x.id, at: x.created_at, main: RESULT[x.status] ?? x.status, sub: `${x.kind === "order_confirmation" ? "Confirmation de commande" : x.kind} · ${x.recipient}` })) };
    }
    const r = await supabase.from("audit_logs").select("id, created_at, action, entity, details", opt).order("created_at", down).order("id").range(a, b);
    return { ...r, data: (r.data ?? []).map((x) => ({ id: x.id, at: x.created_at, main: `${ACTION[x.action] ?? x.action} : ${x.entity}`, sub: Object.entries((x.details ?? {}) as Record<string, unknown>).map(([k, v]) => `${k} : ${Array.isArray(v) ? v.join(", ") : String(v)}`).join(" · ") })) };
  });
  return (
    <>
      <PageTitle title="Journaux" />
      <div className="my-6 max-w-xs"><Choice label="Type de journal" value={tab} onChange={setTab} options={TABS} /></div>
      <PagedList list={list} empty="Rien à afficher">{(r) => <Row main={r.main} sub={r.sub} aside={<span className="text-sm text-muted-foreground">{formatDateTime(r.at)}</span>} />}</PagedList>
    </>
  );
}
