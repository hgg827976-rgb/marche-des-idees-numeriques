import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, PageTitle, Pill } from "@/components/site/ui";
import { usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";
import { sanitizeAdminSearch } from "@/lib/admin-search";

export const Route = createFileRoute("/_authenticated/admin/guides/")({ component: Guides });
function Guides() {
  const [q, setQ] = useState("");
  const [publication, setPublication] = useState("tous");
  const list = usePaged(["admin", "guides", q, publication], (a, b) => {
    let query = supabase
      .from("guides")
      .select("id, title, slug, excerpt, is_published, updated_at", { count: "exact" });
    const search = sanitizeAdminSearch(q);
    if (search)
      query = query.or(`title.ilike.%${search}%,slug.ilike.%${search}%,excerpt.ilike.%${search}%`);
    if (publication !== "tous") query = query.eq("is_published", publication === "published");
    return query.order("updated_at", { ascending: false }).order("id").range(a, b);
  });
  return (
    <>
      <PageTitle
        title="Guides"
        action={
          <Button asChild>
            <Link to="/admin/guides/$id" params={{ id: "nouveau" }}>
              Nouveau guide
            </Link>
          </Button>
        }
      />
      <div className="my-6 grid gap-3 sm:grid-cols-[1fr_12rem]">
        <Input
          type="search"
          aria-label="Rechercher un guide"
          placeholder="Titre, adresse ou résumé"
          maxLength={120}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Choice
          label="Publication"
          value={publication}
          onChange={setPublication}
          options={[
            { value: "tous", label: "Tous les guides" },
            { value: "published", label: "Publiés" },
            { value: "draft", label: "Brouillons" },
          ]}
        />
      </div>
      <div className="mt-6">
        <PagedList list={list} empty="Aucun guide">
          {(g) => (
            <Row
              main={
                <Link to="/admin/guides/$id" params={{ id: g.id }} className="hover:text-primary">
                  {g.title}
                </Link>
              }
              sub={`Modifié le ${formatDate(g.updated_at)}`}
              aside={
                <Pill tone={g.is_published ? "success" : "neutral"}>
                  {g.is_published ? "Publié" : "Brouillon"}
                </Pill>
              }
            />
          )}
        </PagedList>
      </div>
    </>
  );
}
