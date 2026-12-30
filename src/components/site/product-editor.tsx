import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "@/components/site/confirm";
import { EbookFields, readEbook } from "@/components/site/ebook-editor";
import { Choice, Field, QueryView } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { EBOOK_CATEGORY_ID } from "@/lib/ebook";
import { errorMessage, formatSize, parsePrice, slugify, STATUS, UserError } from "@/lib/format";

const MAX_FILE = 50 * 1024 * 1024;

/** Formulaire commun. `sellerId` : produit d'un vendeur, sinon produit de la boutique (admin). */
export function ProductForm({ product: p, sellerId, admin, locked, onSaved }: { product: Tables<"products"> | null; sellerId?: string; admin?: boolean; locked?: boolean; onSaved: (id: string) => void }) {
  const qc = useQueryClient();
  const [category, setCategory] = useState(p?.category_id ?? "");
  const [status, setStatus] = useState<string>(p?.status ?? "draft");
  const [demo, setDemo] = useState(p?.is_demo ?? false);
  const [featured, setFeatured] = useState(p?.is_featured ?? false);
  const cats = useQuery({
    queryKey: ["all-categories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, name").order("sort_order");
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const get = (k: string) => String(f.get(k) ?? "").trim();
      const price = parsePrice(get("price"));
      if (price === null || price < 50) throw new UserError("Indiquez un prix d’au moins 0,50 €, par exemple 19,90.");
      if (!category) throw new UserError("Choisissez une catégorie.");
      const slug = slugify(get("slug") || get("title"));
      if (!slug) throw new UserError("Le titre doit contenir des lettres ou des chiffres.");
      const values = {
        title: get("title"),
        slug,
        category_id: category,
        short_description: get("short"),
        description: get("description"),
        highlights: get("highlights").split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 10),
        price_cents: price,
        format: get("format").toUpperCase(),
        ...(category === EBOOK_CATEGORY_ID ? { ebook: readEbook(f) } : {}),
        ...(admin ? { status: status as Tables<"products">["status"], is_demo: demo, is_featured: featured } : { status: "draft" as const }),
      };
      const q = p
        ? supabase.from("products").update(values).eq("id", p.id)
        : supabase.from("products").insert({ ...values, seller_id: sellerId ?? null });
      const { data, error } = await q.select("id").maybeSingle();
      if (error?.code === "23505") throw new UserError("Cette adresse de page est déjà utilisée. Modifiez-la.");
      if (error) throw error;
      if (!data) throw new UserError("Ce produit ne peut plus être modifié.");
      return data.id;
    },
    onSuccess: async (id) => {
      toast.success("Produit enregistré");
      await qc.invalidateQueries();
      onSaved(id);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
      <fieldset disabled={locked || save.isPending} className="space-y-5">
        <Field label="Titre">{(id) => <Input id={id} name="title" required minLength={3} maxLength={120} defaultValue={p?.title} />}</Field>
        <Field label="Adresse de la page" hint="Facultatif : créée à partir du titre.">{(id) => <Input id={id} name="slug" maxLength={80} defaultValue={p?.slug} />}</Field>
        <Field label="Catégorie">{(id) => <Choice id={id} value={category} onChange={setCategory} options={(cats.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />}</Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Prix en euros">{(id) => <Input id={id} name="price" required inputMode="decimal" placeholder="19,90" defaultValue={p ? (p.price_cents / 100).toFixed(2).replace(".", ",") : ""} />}</Field>
          <Field label="Format">{(id) => <Input id={id} name="format" required maxLength={8} placeholder="PDF" defaultValue={p?.format} />}</Field>
        </div>
        <Field label="Résumé" hint="De 10 à 240 caractères.">{(id) => <Textarea id={id} name="short" required minLength={10} maxLength={240} rows={2} defaultValue={p?.short_description} />}</Field>
        <Field label="Description" hint="20 caractères minimum.">{(id) => <Textarea id={id} name="description" required minLength={20} maxLength={8000} rows={8} defaultValue={p?.description} />}</Field>
        <Field label="Points clés" hint="Un par ligne, 10 au maximum.">{(id) => <Textarea id={id} name="highlights" rows={4} defaultValue={p?.highlights.join("\n")} />}</Field>
        {category === EBOOK_CATEGORY_ID && <EbookFields value={p?.ebook} />}
        {admin && (
          <>
            <Field label="Statut">{(id) => <Choice id={id} value={status} onChange={setStatus} options={["draft", ...(p?.seller_id ? ["pending", "rejected"] : []), "approved", "archived"].map((s) => ({ value: s, label: STATUS[s]?.label ?? s }))} />}</Field>
            <Toggle label="Démo — non disponible à l’achat" checked={demo} onChange={setDemo} />
            <Toggle label="Mettre en avant sur l’accueil" checked={featured} onChange={setFeatured} />
          </>
        )}
        <Button type="submit">Enregistrer</Button>
      </fieldset>
    </form>
  );
}
export const Toggle = ({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) => (
  <label className="flex min-h-11 items-center justify-between gap-4 text-sm font-medium">
    {label}
    <Switch checked={checked} onCheckedChange={onChange} disabled={disabled ?? false} />
  </label>
);

export function FileManager({ productId, locked }: { productId: string; locked?: boolean }) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["product-files", productId],
    queryFn: async () => {
      const { data, error } = await supabase.from("product_files").select("*").eq("product_id", productId).order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (file.size === 0 || file.size > MAX_FILE) throw new UserError("Le fichier doit peser entre 1 octet et 50 Mo.");
      const ext = /\.([a-z0-9]{1,8})$/i.exec(file.name)?.[1]?.toLowerCase();
      const path = `${productId}/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;
      const up = await supabase.storage.from("product-files").upload(path, file);
      if (up.error) throw new UserError("Le fichier n’a pas pu être envoyé. Réessayez.");
      const { error } = await supabase.from("product_files").insert({ product_id: productId, storage_path: path, file_name: file.name.slice(-200), size_bytes: file.size });
      if (error) {
        await supabase.storage.from("product-files").remove([path]);
        throw error;
      }
    },
    onSuccess: () => { toast.success("Fichier ajouté"); return qc.invalidateQueries({ queryKey: ["product-files", productId] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useAction(async (f: { id: string; storage_path: string }) => {
    const res = await supabase.from("product_files").delete().eq("id", f.id);
    if (!res.error) await supabase.storage.from("product-files").remove([f.storage_path]);
    return res;
  }, "Fichier supprimé");
  return (
    <section>
      <h2 className="text-xl font-extrabold">Fichiers à livrer</h2>
      <p className="mt-1 text-sm text-muted-foreground">Fichiers privés, 50 Mo maximum chacun. Ils ne sont accessibles qu’après un paiement confirmé.</p>
      <QueryView query={query}>
        {(files) => (
          <ul className="mt-4 divide-y border-y">
            {files.length === 0 && <li className="py-4 text-sm">Aucun fichier. Le produit ne peut pas être livré.</li>}
            {files.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0 break-all">{f.file_name} <span className="text-muted-foreground">({formatSize(f.size_bytes)})</span></span>
                {!locked && <Confirm title="Supprimer ce fichier ?" text="Les clients qui l’ont acheté ne pourront plus le télécharger." action="Supprimer" onConfirm={() => remove.mutate(f)} trigger={<Button variant="ghost" size="sm">Supprimer</Button>} />}
              </li>
            ))}
          </ul>
        )}
      </QueryView>
      {!locked && (
        <div className="mt-4">
          <Field label={upload.isPending ? "Envoi en cours…" : "Ajouter un fichier"}>
            {(id) => <Input id={id} type="file" disabled={upload.isPending} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />}
          </Field>
        </div>
      )}
    </section>
  );
}
