import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PagedList, Row } from "@/components/site/paged-list";
import { PageTitle, Pill } from "@/components/site/ui";
import { usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/guides/")({ component: Guides });
function Guides() {
  const list = usePaged(["admin", "guides"], (a, b) => supabase.from("guides").select("id, title, is_published, updated_at", { count: "exact" }).order("updated_at", { ascending: false }).order("id").range(a, b));
  return (
    <>
      <PageTitle
        title="Guides"
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><Link to="/admin/studio-ia">Studio IA</Link></Button>
            <Button asChild><Link to="/admin/guides/$id" params={{ id: "nouveau" }}>Nouveau guide</Link></Button>
          </div>
        }
      />
      <div className="mt-6"><PagedList list={list} empty="Aucun guide">{(g) => <Row main={<Link to="/admin/guides/$id" params={{ id: g.id }} className="hover:text-primary">{g.title}</Link>} sub={`Modifié le ${formatDate(g.updated_at)}`} aside={<Pill tone={g.is_published ? "success" : "neutral"}>{g.is_published ? "Publié" : "Brouillon"}</Pill>} />}</PagedList></div>
    </>
  );
}
