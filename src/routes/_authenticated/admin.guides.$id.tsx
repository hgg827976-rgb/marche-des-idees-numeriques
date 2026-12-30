import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "@/components/site/confirm";
import { Toggle } from "@/components/site/product-editor";
import { Empty, Field, PageTitle, QueryView } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { slugify } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/guides/$id")({ component: Edit });
function Edit() {
  const { id } = Route.useParams();
  const query = useQuery({
    queryKey: ["admin", "guide", id],
    enabled: id !== "nouveau",
    queryFn: async () => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { data, error } = await supabase.from("guides").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="max-w-2xl">
      <Link to="/admin/guides" className="text-sm font-medium text-primary hover:underline">Tous les guides</Link>
      <div className="mt-3"><PageTitle title={id === "nouveau" ? "Nouveau guide" : "Modifier le guide"} /></div>
      {id === "nouveau" ? <GuideForm g={null} /> : <QueryView query={query}>{(g) => (g ? <GuideForm key={g.id} g={g} /> : <Empty title="Guide introuvable" />)}</QueryView>}
    </div>
  );
}
function GuideForm({ g }: { g: Tables<"guides"> | null }) {
  const navigate = useNavigate();
  const [pub, setPub] = useState(g?.is_published ?? false);
  const back = () => void navigate({ to: "/admin/guides" });
  const save = useAction((f: FormData) => {
    const get = (k: string) => String(f.get(k)).trim();
    const v = { title: get("title"), slug: slugify(get("slug") || get("title")), excerpt: get("excerpt"), body: get("body"), is_published: pub, published_at: pub ? (g?.published_at ?? new Date().toISOString()) : (g?.published_at ?? null) };
    return g ? supabase.from("guides").update(v).eq("id", g.id) : supabase.from("guides").insert(v);
  }, "Guide enregistré", back);
  const del = useAction((id: string) => supabase.from("guides").delete().eq("id", id), "Guide supprimé", back);
  return (
    <form className="mt-8 space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
      <Field label="Titre">{(id) => <Input id={id} name="title" required minLength={3} maxLength={140} defaultValue={g?.title} />}</Field>
      <Field label="Adresse de la page" hint="Facultatif : créée à partir du titre.">{(id) => <Input id={id} name="slug" defaultValue={g?.slug} />}</Field>
      <Field label="Résumé" hint="Affiché dans les moteurs de recherche.">{(id) => <Textarea id={id} name="excerpt" maxLength={300} rows={2} defaultValue={g?.excerpt} />}</Field>
      <Field label="Texte">{(id) => <Textarea id={id} name="body" required rows={16} defaultValue={g?.body} />}</Field>
      <Toggle label="Publié" checked={pub} onChange={setPub} />
      <div className="flex gap-3"><Button type="submit" disabled={save.isPending}>Enregistrer</Button>{g && <Confirm title="Supprimer ce guide ?" text="Cette action est définitive." action="Supprimer" onConfirm={() => del.mutate(g.id)} trigger={<Button type="button" variant="outline">Supprimer</Button>} />}</div>
    </form>
  );
}
