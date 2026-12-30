import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Confirm } from "@/components/site/confirm";
import { Toggle } from "@/components/site/product-editor";
import { Field, PageTitle, QueryView } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { slugify } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/articles/themes")({ component: Themes });
function Themes() {
  const query = useQuery({
    queryKey: ["admin", "topics"],
    queryFn: async () => { const { data, error } = await supabase.from("news_topics").select("*").order("sort_order").order("id"); if (error) throw error; return data; },
  });
  return (
    <div className="max-w-3xl">
      <Link to="/admin/articles" className="text-sm font-medium text-primary hover:underline">Tous les articles</Link>
      <div className="mt-3"><PageTitle title="Thèmes d’actualité" intro="Un thème masqué disparaît du menu et de ses pages, ses articles restent en ligne." /></div>
      <QueryView query={query}>{(rows) => <div className="mt-8 space-y-4">{rows.map((t) => <TopicForm key={t.id} t={t} next={0} />)}<h2 className="pt-6 text-xl font-extrabold">Nouveau thème</h2><TopicForm key={`new-${rows.length}`} t={null} next={Math.max(0, ...rows.map((r) => r.sort_order)) + 1} /></div>}</QueryView>
    </div>
  );
}
function TopicForm({ t, next }: { t: Tables<"news_topics"> | null; next: number }) {
  const [active, setActive] = useState(t?.is_active ?? true);
  const save = useAction((f: FormData) => {
    const name = String(f.get("name")).trim();
    const v = { name, description: String(f.get("description")).trim(), sort_order: Number(f.get("sort_order")), is_active: active };
    // L'adresse d'un thème existant reste stable, même renommé.
    return t ? supabase.from("news_topics").update(v).eq("id", t.id) : supabase.from("news_topics").insert({ ...v, slug: slugify(name) });
  }, "Thème enregistré");
  const del = useAction((id: string) => supabase.from("news_topics").delete().eq("id", id), "Thème supprimé");
  return (
    <form className="grid gap-3 rounded-lg border p-4 sm:grid-cols-[1fr_6rem]" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
      <Field label="Nom">{(id) => <Input id={id} name="name" required minLength={2} maxLength={80} defaultValue={t?.name} />}</Field>
      <Field label="Ordre">{(id) => <Input id={id} name="sort_order" type="number" required defaultValue={t?.sort_order ?? next} />}</Field>
      <div className="sm:col-span-2"><Field label="Description">{(id) => <Input id={id} name="description" maxLength={300} defaultValue={t?.description} />}</Field></div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Toggle label="Visible" checked={active} onChange={setActive} /><Button type="submit" size="sm" disabled={save.isPending}>Enregistrer</Button>
        {t && <Confirm title="Supprimer ce thème ?" text="Impossible s’il contient des articles : masquez-le plutôt." action="Supprimer" onConfirm={() => del.mutate(t.id)} trigger={<Button type="button" size="sm" variant="ghost">Supprimer</Button>} />}
      </div>
    </form>
  );
}
