import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Confirm } from "@/components/site/confirm";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, PageTitle, Pill } from "@/components/site/ui";
import { useAction, usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { NEWS_NAME, WORKFLOW } from "@/lib/articles";
import { formatDate } from "@/lib/format";
import { meQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/admin/articles/")({ component: Articles });
const ALL = "tous";
function Articles() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(ALL);
  const [section, setSection] = useState(ALL);
  const { data: me } = useQuery(meQuery);
  const list = usePaged(["admin", "articles", q, status, section], (a, b) => {
    let query = supabase.from("guides").select("id, title, section, workflow_status, author_name, updated_at, published_at, ai_generated, news_topics(name)", { count: "exact" });
    const word = q.trim().replace(/[%_\\]/g, "");
    if (word) query = query.ilike("title", `%${word}%`);
    if (status !== ALL) query = query.eq("workflow_status", status);
    if (section !== ALL) query = query.eq("section", section);
    return query.order("updated_at", { ascending: false }).order("id").range(a, b);
  });
  const remove = useAction((id: string) => supabase.from("guides").delete().eq("id", id).eq("is_published", false), "Article supprimé");
  return (
    <>
      <PageTitle title="Articles" intro="Actualités et guides : brouillons, relecture et publication." action={
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link to="/admin/articles/generator">Générer depuis des liens</Link></Button>
          <Button asChild variant="outline"><Link to="/admin/articles/$id" params={{ id: "nouveau" }}>Article vierge</Link></Button>
          {me?.isAdmin && <Button asChild variant="ghost"><Link to="/admin/articles/themes">Thèmes</Link></Button>}
        </div>
      } />
      <div className="my-6 grid gap-3 sm:grid-cols-3">
        <Input type="search" aria-label="Rechercher un article" placeholder="Rechercher un titre" value={q} onChange={(e) => setQ(e.target.value)} />
        <Choice label="Statut" value={status} onChange={setStatus} options={[{ value: ALL, label: "Tous les statuts" }, ...WORKFLOW]} />
        <Choice label="Rubrique" value={section} onChange={setSection} options={[{ value: ALL, label: "Toutes les rubriques" }, { value: "actualite", label: NEWS_NAME }, { value: "guide", label: "Guides" }]} />
      </div>
      <PagedList list={list} empty="Aucun article">
        {(g) => {
          const s = WORKFLOW.find((w) => w.value === g.workflow_status) ?? WORKFLOW[0];
          return <Row main={<Link to="/admin/articles/$id" params={{ id: g.id }} className="hover:text-primary">{g.title}</Link>} sub={[g.section === "actualite" ? (g.news_topics?.name ?? NEWS_NAME) : "Guide", g.author_name, `modifié le ${formatDate(g.updated_at)}`].filter(Boolean).join(" · ")} aside={<>
            {g.ai_generated && <Pill tone="info">IA</Pill>}<Pill tone={s.tone}>{s.label}</Pill>
            {me?.isAdmin && g.workflow_status !== "published" && <Confirm title="Supprimer cet article ?" text="Cette action est définitive. Pour le garder sans l’afficher, choisissez plutôt le statut « Archivé »." action="Supprimer" onConfirm={() => remove.mutate(g.id)} trigger={<Button size="sm" variant="ghost">Supprimer</Button>} />}
          </>} />;
        }}
      </PagedList>
    </>
  );
}
