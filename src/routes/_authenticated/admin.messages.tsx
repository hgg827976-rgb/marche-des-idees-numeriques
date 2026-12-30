import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PagedList, Row } from "@/components/site/paged-list";
import { PageTitle, Pill } from "@/components/site/ui";
import { useAction, usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { formatDateTime } from "@/lib/format";

const TOPICS: Record<string, string> = { question: "Question", commande: "Commande", vendeur: "Vendeur", donnees: "Données personnelles", autre: "Autre" };
export const Route = createFileRoute("/_authenticated/admin/messages")({ component: Messages });
function Messages() {
  const list = usePaged(["admin", "messages"], (a, b) => supabase.from("contact_messages").select("*", { count: "exact" }).order("is_handled").order("created_at", { ascending: false }).order("id").range(a, b));
  const set = useAction((v: { id: string; done: boolean }) => supabase.from("contact_messages").update({ is_handled: v.done }).eq("id", v.id), "Message mis à jour");
  return (
    <>
      <PageTitle title="Messages" />
      <div className="mt-6"><PagedList list={list} empty="Aucun message">
        {(m) => <><Row main={`${m.name} · ${TOPICS[m.topic] ?? m.topic}`} sub={<><a className="text-primary underline" href={`mailto:${m.email}`}>{m.email}</a> · {formatDateTime(m.created_at)}</>} aside={<>{m.is_handled && <Pill tone="success">Traité</Pill>}<Button variant="outline" size="sm" disabled={set.isPending} onClick={() => set.mutate({ id: m.id, done: !m.is_handled })}>{m.is_handled ? "Rouvrir" : "Marquer traité"}</Button></>} /><p className="mt-3 whitespace-pre-line break-words text-sm">{m.message}</p></>}
      </PagedList></div>
    </>
  );
}
