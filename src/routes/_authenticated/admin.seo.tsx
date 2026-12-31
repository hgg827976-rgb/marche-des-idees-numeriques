import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, Notice, PageTitle, Pill } from "@/components/site/ui";
import { usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { guideSeoIssues } from "@/lib/guide-seo";

type Guide = {
  id: string;
  title: string;
  excerpt: string;
  is_published: boolean;
};

export const Route = createFileRoute("/_authenticated/admin/seo")({ component: Seo });

function Seo() {
  const [status, setStatus] = useState("all");
  const list = usePaged<Guide>(["admin", "seo", status], (from, to) => {
    let query = supabase
      .from("guides")
      .select("id, title, excerpt, is_published", { count: "exact" });
    if (status !== "all") query = query.eq("is_published", status === "published");
    return query.order("updated_at", { ascending: false }).order("id").range(from, to);
  });
  return (
    <div>
      <PageTitle
        title="SEO des articles"
        intro="Contrôlez les titres et résumés utilisés pour les métadonnées des guides."
      />
      <div className="mt-6">
        <Notice>
          Ces indications sont des repères éditoriaux, pas une mesure de classement ni une garantie
          de visibilité. Les données de Search Console ne sont pas connectées.
        </Notice>
      </div>
      <div className="my-6 max-w-xs">
        <Choice
          label="Statut des articles"
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: "Tous les articles" },
            { value: "published", label: "Publiés" },
            { value: "draft", label: "Brouillons" },
          ]}
        />
      </div>
      <PagedList<Guide> list={list} empty="Aucun article">
        {(guide) => {
          const issues = guideSeoIssues(guide.title, guide.excerpt);
          return (
            <Row
              main={guide.title}
              sub={issues.length ? issues.join(" · ") : "Titre et résumé présents"}
              aside={
                <>
                  <Pill tone={guide.is_published ? "success" : "neutral"}>
                    {guide.is_published ? "Publié" : "Brouillon"}
                  </Pill>
                  {issues.length > 0 && <Pill tone="warning">À vérifier</Pill>}
                  <Button asChild size="sm" variant="outline">
                    <Link to="/admin/guides/$id" params={{ id: guide.id }}>
                      Modifier
                    </Link>
                  </Button>
                </>
              }
            />
          );
        }}
      </PagedList>
    </div>
  );
}
