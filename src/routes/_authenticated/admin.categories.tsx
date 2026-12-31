import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "@/components/site/confirm";
import { Toggle } from "@/components/site/product-editor";
import { Choice, Field, PageTitle, QueryView } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { slugify } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/categories")({ component: Categories });
function Categories() {
  const [q, setQ] = useState("");
  const [visibility, setVisibility] = useState("toutes");
  const query = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("*").order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const rows = useMemo(() => {
    const search = q.trim().toLocaleLowerCase();
    return (query.data ?? []).filter((category) => {
      const matchesSearch =
        !search ||
        [category.name, category.slug, category.description].some((value) =>
          value.toLocaleLowerCase().includes(search),
        );
      const matchesVisibility =
        visibility === "toutes" || category.is_active === (visibility === "active");
      return matchesSearch && matchesVisibility;
    });
  }, [query.data, q, visibility]);
  return (
    <div className="max-w-2xl">
      <PageTitle title="Catégories" />
      <div className="my-6 grid gap-3 sm:grid-cols-[1fr_12rem]">
        <Input
          type="search"
          aria-label="Rechercher une catégorie"
          placeholder="Nom, adresse ou description"
          maxLength={120}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Choice
          label="Visibilité"
          value={visibility}
          onChange={setVisibility}
          options={[
            { value: "toutes", label: "Toutes" },
            { value: "active", label: "Visibles" },
            { value: "inactive", label: "Masquées" },
          ]}
        />
      </div>
      <QueryView query={query}>
        {() => (
          <div className="mt-8 divide-y border-y">
            {rows.length === 0 && (
              <p className="py-6 text-sm text-muted-foreground">
                Aucune catégorie ne correspond à ces filtres.
              </p>
            )}
            {rows.map((c) => (
              <Edit key={c.id} c={c} />
            ))}
            <details className="py-4">
              <summary className="cursor-pointer font-bold text-primary">
                Ajouter une catégorie
              </summary>
              <CategoryForm key={rows.length} c={null} />
            </details>
          </div>
        )}
      </QueryView>
    </div>
  );
}
function Edit({ c }: { c: Tables<"categories"> }) {
  const toggle = useAction(
    (v: boolean) => supabase.from("categories").update({ is_active: v }).eq("id", c.id),
    "Catégorie mise à jour",
  );
  const del = useAction(
    (_: null) => supabase.from("categories").delete().eq("id", c.id),
    "Catégorie supprimée",
  );
  return (
    <details className="py-4">
      <summary className="cursor-pointer font-bold">
        {c.name}
        {!c.is_active && " (masquée)"}
      </summary>
      <CategoryForm c={c} />
      <div className="mt-3">
        <Toggle
          label="Visible sur le site"
          checked={c.is_active}
          onChange={(v) => toggle.mutate(v)}
          disabled={toggle.isPending}
        />
      </div>
      <Confirm
        title={`Supprimer « ${c.name} » ?`}
        text="Une catégorie qui contient des produits ne peut pas être supprimée."
        action="Supprimer"
        onConfirm={() => del.mutate(null)}
        trigger={
          <Button variant="ghost" size="sm">
            Supprimer
          </Button>
        }
      />
    </details>
  );
}
function CategoryForm({ c }: { c: Tables<"categories"> | null }) {
  const save = useAction((f: FormData) => {
    const name = String(f.get("name")).trim();
    const v = {
      name,
      slug: slugify(String(f.get("slug")) || name),
      description: String(f.get("description")).trim(),
      sort_order: Number(f.get("order")) || 0,
    };
    return c
      ? supabase.from("categories").update(v).eq("id", c.id)
      : supabase.from("categories").insert(v);
  }, "Catégorie enregistrée");
  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(new FormData(e.currentTarget));
      }}
    >
      <Field label="Nom">
        {(id) => (
          <Input id={id} name="name" required minLength={2} maxLength={60} defaultValue={c?.name} />
        )}
      </Field>
      <div className="grid grid-cols-[1fr_6rem] gap-4">
        <Field label="Adresse de la page">
          {(id) => <Input id={id} name="slug" defaultValue={c?.slug} />}
        </Field>
        <Field label="Ordre">
          {(id) => <Input id={id} name="order" type="number" defaultValue={c?.sort_order ?? 10} />}
        </Field>
      </div>
      <Field label="Description">
        {(id) => (
          <Textarea id={id} name="description" maxLength={400} defaultValue={c?.description} />
        )}
      </Field>
      <Button type="submit" size="sm" disabled={save.isPending}>
        Enregistrer
      </Button>
    </form>
  );
}
