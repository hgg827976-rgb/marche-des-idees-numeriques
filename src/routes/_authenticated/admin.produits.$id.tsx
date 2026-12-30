import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "@/components/site/confirm";
import { EbookMedia } from "@/components/site/ebook-editor";
import { FileManager, ProductForm } from "@/components/site/product-editor";
import { Empty, Field, Notice, PageTitle, QueryView, StatusPill } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/produits/$id")({ component: Edit });
function Edit() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["product-edit", id],
    queryFn: async () => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { data, error } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const [note, setNote] = useState("");
  const review = useAction((ok: boolean) => supabase.rpc("review_product", { _product_id: id, _approve: ok, _note: note }), "Décision enregistrée", () => setNote(""));
  const del = useAction((_: null) => supabase.from("products").delete().eq("id", id), "Produit supprimé", () => void navigate({ to: "/admin/produits" }));
  const saved = (next: string) => void navigate({ to: "/admin/produits/$id", params: { id: next } });
  if (id === "nouveau") return <div className="max-w-2xl"><PageTitle title="Nouveau produit" intro="Enregistrez la fiche en brouillon, puis ajoutez la couverture et les fichiers." /><div className="mt-8"><ProductForm product={null} admin onSaved={saved} /></div></div>;
  return (
    <div className="max-w-2xl">
      <Link to="/admin/produits" className="text-sm font-medium text-primary hover:underline">Tous les produits</Link>
      <QueryView query={query}>
        {(p) => !p ? <Empty title="Produit introuvable" /> : (
          <div className="mt-3 space-y-10">
            <PageTitle title={p.title} action={<StatusPill status={p.status} />} />
            {p.status === "pending" && (
              <section className="space-y-4 rounded-lg bg-secondary p-5">
                <h2 className="text-xl font-extrabold">Examen</h2>
                <p className="text-sm">Contrôlez la fiche et les fichiers. Un produit approuvé devient visible, mais les ventes de vendeurs restent fermées.</p>
                <Field label="Message au vendeur" hint="Obligatoire en cas de refus.">{(fid) => <Textarea id={fid} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className="bg-card" />}</Field>
                <div className="flex gap-3"><Button disabled={review.isPending} onClick={() => review.mutate(true)}>Approuver</Button><Button variant="outline" disabled={review.isPending} onClick={() => review.mutate(false)}>Refuser</Button></div>
              </section>
            )}
            {p.is_demo && <Notice tone="warning">Fiche de démonstration. Avant de la vendre, remplacez son contenu, ajoutez le vrai fichier et désactivez l’option « Démo ».</Notice>}
            <ProductForm key={`${p.id}-${p.status}`} product={p} admin onSaved={saved} />
            <EbookMedia product={p} admin />
            <FileManager productId={p.id} />
            <Confirm title="Supprimer ce produit ?" text="Cette action est définitive. Un produit déjà commandé ne peut pas être supprimé : archivez-le." action="Supprimer" onConfirm={() => del.mutate(null)} trigger={<Button variant="outline">Supprimer le produit</Button>} />
          </div>
        )}
      </QueryView>
    </div>
  );
}
