import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/site/confirm";
import { EbookMedia } from "@/components/site/ebook-editor";
import { FileManager, ProductForm } from "@/components/site/product-editor";
import { Empty, Notice, PageTitle, QueryView, StatusPill } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/vendeur/produits/$id")({ component: Edit });
function Edit() {
  const { id } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: ["seller-product", userId, id],
    queryFn: async () => {
      const seller = await supabase.from("sellers").select("id").eq("user_id", userId).eq("status", "active").maybeSingle();
      if (seller.error) throw seller.error;
      if (!seller.data) return null;
      const sellerId = seller.data.id;
      if (!/^[0-9a-f-]{36}$/i.test(id)) return { sellerId, product: null };
      const { data, error } = await supabase.from("products").select("*").eq("id", id).eq("seller_id", sellerId).maybeSingle();
      if (error) throw error;
      return { sellerId, product: data };
    },
  });
  const status = useAction((s: "pending" | "draft") => supabase.from("products").update({ status: s }).eq("id", id), "Statut mis à jour");
  const del = useAction((_: null) => supabase.from("products").delete().eq("id", id), "Produit supprimé", () => void navigate({ to: "/vendeur" }));
  const saved = (next: string) => void navigate({ to: "/vendeur/produits/$id", params: { id: next } });
  return (
    <div>
      <Link to="/vendeur" className="text-sm font-medium text-primary hover:underline">Espace vendeur</Link>
      <QueryView query={query}>
        {(d) => {
          if (!d) return <Empty title="Espace vendeur non actif" />;
          if (id === "nouveau") return <div className="mt-3 space-y-8"><PageTitle title="Nouveau produit" intro="Enregistrez la fiche, ajoutez vos fichiers, puis soumettez le produit." /><ProductForm product={null} sellerId={d.sellerId} onSaved={saved} /></div>;
          const p = d.product;
          if (!p) return <Empty title="Produit introuvable" />;
          const editable = p.status === "draft" || p.status === "rejected";
          return (
            <div className="mt-3 space-y-10">
              <PageTitle title={p.title} action={<StatusPill status={p.status} />} />
              {p.review_note && p.status === "rejected" && <Notice tone="warning"><strong>Motif du refus :</strong> {p.review_note}</Notice>}
              {p.status === "pending" && <Notice>Votre produit est en cours d’examen et ne peut pas être modifié.</Notice>}
              {p.status === "approved" && <Notice>Produit approuvé et visible. Les ventes de créateurs ne sont pas encore ouvertes.</Notice>}
              <ProductForm key={p.id} product={p} sellerId={d.sellerId} locked={!editable} onSaved={saved} />
              <EbookMedia product={p} locked={!editable} />
              <FileManager productId={p.id} locked={!editable} />
              <div className="flex flex-wrap gap-3">
                {editable && <Button disabled={status.isPending} onClick={() => status.mutate("pending")}>Soumettre à validation</Button>}
                {p.status === "pending" && <Button variant="outline" disabled={status.isPending} onClick={() => status.mutate("draft")}>Retirer de l’examen</Button>}
                {editable && <Confirm title="Supprimer ce produit ?" text="Cette action est définitive." action="Supprimer" onConfirm={() => del.mutate(null)} trigger={<Button variant="outline">Supprimer</Button>} />}
              </div>
            </div>
          );
        }}
      </QueryView>
    </div>
  );
}
