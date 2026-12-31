import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, PageTitle, Pill, StatusPill } from "@/components/site/ui";
import { usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { formatPrice, STATUS } from "@/lib/format";
import { sanitizeAdminSearch } from "@/lib/admin-search";

export const Route = createFileRoute("/_authenticated/admin/produits/")({ component: Products });
function Products() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("tous");
  const list = usePaged(["admin", "products", q, status], (from, to) => {
    let query = supabase
      .from("products")
      .select("id, title, price_cents, status, is_demo, sellers(display_name), product_files(id)", {
        count: "exact",
      });
    const search = sanitizeAdminSearch(q);
    if (search) query = query.or(`title.ilike.%${search}%,short_description.ilike.%${search}%`);
    if (status !== "tous") query = query.eq("status", status as Tables<"products">["status"]);
    return query.order("created_at", { ascending: false }).order("id").range(from, to);
  });
  return (
    <>
      <PageTitle
        title="Produits"
        action={
          <Button asChild>
            <Link to="/admin/produits/$id" params={{ id: "nouveau" }}>
              Nouveau produit
            </Link>
          </Button>
        }
      />
      <div className="my-6 grid gap-3 sm:grid-cols-[1fr_12rem]">
        <Input
          type="search"
          aria-label="Rechercher un produit"
          placeholder="Titre ou résumé"
          maxLength={120}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Choice
          label="Statut"
          value={status}
          onChange={setStatus}
          options={[
            { value: "tous", label: "Tous statuts" },
            ...["draft", "pending", "approved", "rejected", "archived"].map((s) => ({
              value: s,
              label: STATUS[s]?.label ?? s,
            })),
          ]}
        />
      </div>
      <PagedList list={list} empty="Aucun produit">
        {(p) => (
          <Row
            main={
              <Link to="/admin/produits/$id" params={{ id: p.id }} className="hover:text-primary">
                {p.title}
              </Link>
            }
            sub={`${formatPrice(p.price_cents)} · ${p.sellers?.display_name ?? "Boutique"} · ${p.product_files.length} fichier(s)`}
            aside={
              <>
                {p.is_demo && <Pill tone="warning">Démo</Pill>}
                <StatusPill status={p.status} />
              </>
            }
          />
        )}
      </PagedList>
    </>
  );
}
