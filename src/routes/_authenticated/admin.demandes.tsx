import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, Field, PageTitle, StatusPill } from "@/components/site/ui";
import { useAction, usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { countryLabel, formatDate } from "@/lib/format";
import { sanitizeAdminSearch } from "@/lib/admin-search";

export const Route = createFileRoute("/_authenticated/admin/demandes")({ component: Requests });
type App = Tables<"seller_applications"> & { profiles: { email: string } | null };
function Requests() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("pending");
  const apps = usePaged<App>(["admin", "applications", q, status], (a, b) => {
    let query = supabase
      .from("seller_applications")
      .select("*, profiles(email)", { count: "exact" });
    const search = sanitizeAdminSearch(q);
    if (search) query = query.or(`shop_name.ilike.%${search}%,description.ilike.%${search}%`);
    if (status !== "tous")
      query = query.eq("status", status as Tables<"seller_applications">["status"]);
    return query.order("status").order("created_at", { ascending: false }).order("id").range(a, b);
  });
  const products = usePaged(["admin", "pending-products"], (a, b) =>
    supabase
      .from("products")
      .select("id, title, sellers(display_name)", { count: "exact" })
      .eq("status", "pending")
      .order("created_at")
      .order("id")
      .range(a, b),
  );
  return (
    <div className="space-y-12">
      <PageTitle title="Demandes à examiner" />
      <section>
        <h2 className="mb-4 text-xl font-extrabold">Produits</h2>
        <PagedList list={products} empty="Aucun produit à examiner">
          {(p) => (
            <Row
              main={p.title}
              sub={p.sellers?.display_name}
              aside={
                <Button asChild size="sm">
                  <Link to="/admin/produits/$id" params={{ id: p.id }}>
                    Examiner
                  </Link>
                </Button>
              }
            />
          )}
        </PagedList>
      </section>
      <section>
        <h2 className="mb-4 text-xl font-extrabold">Vendeurs</h2>
        <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_12rem]">
          <Input
            type="search"
            aria-label="Rechercher une demande vendeur"
            placeholder="Boutique ou description"
            maxLength={120}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <Choice
            label="Statut de la demande"
            value={status}
            onChange={setStatus}
            options={[
              { value: "pending", label: "En attente" },
              { value: "approved", label: "Approuvées" },
              { value: "rejected", label: "Refusées" },
              { value: "tous", label: "Tous les statuts" },
            ]}
          />
        </div>
        <PagedList list={apps} empty="Aucune demande vendeur">
          {(a) => <Application a={a} />}
        </PagedList>
      </section>
    </div>
  );
}
function Application({ a }: { a: App }) {
  const [note, setNote] = useState("");
  const review = useAction(
    (ok: boolean) =>
      supabase.rpc("review_seller_application", {
        _application_id: a.id,
        _approve: ok,
        _note: note,
      }),
    "Décision enregistrée",
  );
  return (
    <div>
      <Row
        main={a.shop_name}
        sub={`${a.profiles?.email ?? ""} · ${countryLabel(a.country)} · ${formatDate(a.created_at)}`}
        aside={<StatusPill status={a.status} />}
      />
      <p className="mt-3 whitespace-pre-line text-sm">{a.description}</p>
      <p className="mt-2 break-words text-sm text-muted-foreground">
        Statut : {a.legal_status || "non précisé"} · TVA : {a.vat_number || "non précisée"}
        {a.website && ` · ${a.website}`}
      </p>
      {a.status === "pending" ? (
        <div className="mt-4 space-y-3">
          <Field label="Message au demandeur (facultatif)">
            {(id) => (
              <Textarea
                id={id}
                rows={2}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </Field>
          <div className="flex gap-3">
            <Button size="sm" disabled={review.isPending} onClick={() => review.mutate(true)}>
              Approuver
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={review.isPending}
              onClick={() => review.mutate(false)}
            >
              Refuser
            </Button>
          </div>
        </div>
      ) : (
        a.admin_note && <p className="mt-2 text-sm">Message : {a.admin_note}</p>
      )}
    </div>
  );
}
