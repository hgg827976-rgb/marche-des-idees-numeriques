import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ImagePlus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Choice, Empty, Field, PageTitle, QueryView } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { formatSize } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/media")({ component: MediaLibrary });

const IMAGE_EXTENSIONS = /\.(avif|gif|jpe?g|png|webp)$/i;

interface MediaAsset {
  id: string;
  product_id: string;
  storage_path: string;
  file_name: string;
  size_bytes: number;
  created_at: string;
  products: { title: string } | null;
  url: string | null;
}

function MediaLibrary() {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [productId, setProductId] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const library = useQuery({
    queryKey: ["admin", "media"],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("product_files")
        .select("id, product_id, storage_path, file_name, size_bytes, created_at, products(title)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const assets = rows.filter((row) => IMAGE_EXTENSIONS.test(row.file_name));
      const previews = await Promise.all(
        assets.map(async (asset) => {
          const signed = await supabase.storage
            .from("product-files")
            .createSignedUrl(asset.storage_path, 60 * 30);
          return { ...asset, url: signed.data?.signedUrl ?? null };
        }),
      );
      return previews as MediaAsset[];
    },
  });

  const products = useQuery({
    queryKey: ["admin", "media-products"],
    queryFn: async () => {
      const { data, error } = await supabase.from("products").select("id, title").order("title");
      if (error) throw error;
      return (data ?? []) as { id: string; title: string }[];
    },
  });

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!IMAGE_EXTENSIONS.test(file.name))
        throw new Error("Choisissez une image JPG, PNG, GIF, WebP ou AVIF.");
      if (file.size > 10 * 1024 * 1024) throw new Error("L’image ne doit pas dépasser 10 Mo.");
      if (!productId) throw new Error("Choisissez le produit associé.");
      const ext = file.name.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase() ?? "jpg";
      const path = `${productId}/${crypto.randomUUID()}.${ext}`;
      const up = await supabase.storage
        .from("product-files")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) throw up.error;
      const { error } = await supabase.from("product_files").insert({
        product_id: productId,
        storage_path: path,
        file_name: file.name.slice(0, 200),
        size_bytes: file.size,
      });
      if (error) {
        await supabase.storage.from("product-files").remove([path]);
        throw error;
      }
    },
    onSuccess: async () => {
      toast.success("Image ajoutée à la médiathèque");
      await qc.invalidateQueries({ queryKey: ["admin", "media"] });
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "L’image n’a pas pu être ajoutée."),
  });

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const assets = (library.data ?? []) as MediaAsset[];
    if (!needle) return assets;
    return assets.filter((asset: MediaAsset) =>
      `${asset.file_name} ${(asset.products as unknown as { title?: string } | null)?.title ?? ""}`
        .toLowerCase()
        .includes(needle),
    );
  }, [library.data, query]);

  const deleteAsset = async (asset: { id: string; storage_path: string }) => {
    const { error } = await supabase.from("product_files").delete().eq("id", asset.id);
    if (error) {
      toast.error("L’image n’a pas pu être supprimée.");
      return;
    }
    await supabase.storage.from("product-files").remove([asset.storage_path]);
    toast.success("Image supprimée");
    await qc.invalidateQueries({ queryKey: ["admin", "media"] });
  };

  return (
    <div>
      <PageTitle
        title="Médiathèque"
        intro="Gérez les images associées aux produits à partir du stockage privé du projet."
        action={
          <label className="inline-flex">
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.mutate(file);
                e.target.value = "";
              }}
            />
            <span className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground">
              <ImagePlus className="size-4" /> Ajouter une image
            </span>
          </label>
        }
      />
      <div className="surface-card mt-6 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_18rem]">
          <Field label="Rechercher">
            {(id) => (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id={id}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="pl-9"
                  placeholder="Nom de fichier ou produit"
                />
              </div>
            )}
          </Field>
          <QueryView query={products}>
            {(data) => {
              const rows = data as { id: string; title: string }[];
              return (
                <Field label="Associer à un produit">
                  {(id) => (
                    <Choice
                      id={id}
                      value={productId}
                      onChange={setProductId}
                      placeholder="Choisir un produit"
                      options={rows.map((row) => ({ value: row.id, label: row.title }))}
                    />
                  )}
                </Field>
              );
            }}
          </QueryView>
        </div>
      </div>
      <div className="mt-6">
        <QueryView query={library}>
          {(assets) => {
            void (assets as MediaAsset[]);
            return filtered.length === 0 ? (
              <Empty title="Aucune image">Importez une image et associez-la à un produit.</Empty>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {filtered.map((asset: MediaAsset) => {
                  const product = asset.products as unknown as { title?: string } | null;
                  const isSelected = selected.has(asset.id);
                  return (
                    <article
                      key={asset.id}
                      className={`surface-card group overflow-hidden ${isSelected ? "ring-2 ring-primary" : ""}`}
                    >
                      <button
                        type="button"
                        className="block aspect-[4/3] w-full overflow-hidden bg-secondary"
                        onClick={() =>
                          setSelected((current) => {
                            const next = new Set(current);
                            if (next.has(asset.id)) next.delete(asset.id);
                            else next.add(asset.id);
                            return next;
                          })
                        }
                      >
                        {asset.url ? (
                          <img
                            src={asset.url}
                            alt={asset.file_name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <span className="text-xs text-muted-foreground">Aperçu indisponible</span>
                        )}
                      </button>
                      <div className="p-3">
                        <p className="truncate text-sm font-semibold" title={asset.file_name}>
                          {asset.file_name}
                        </p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {product?.title ?? "Produit"}
                        </p>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-xs text-muted-foreground">
                            {formatSize(asset.size_bytes)}
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => void deleteAsset(asset)}
                          >
                            Supprimer
                          </Button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          }}
        </QueryView>
      </div>
    </div>
  );
}
