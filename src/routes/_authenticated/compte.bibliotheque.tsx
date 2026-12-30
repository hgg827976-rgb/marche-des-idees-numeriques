import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Empty, PageTitle, QueryView } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage, UserError } from "@/lib/format";
import { getDownloadUrl, getMyFiles } from "@/lib/shop.functions";

export const Route = createFileRoute("/_authenticated/compte/bibliotheque")({ component: Library });
function Library() {
  const { userId } = Route.useRouteContext();
  const qc = useQueryClient();
  const loadFiles = useServerFn(getMyFiles);
  const getUrl = useServerFn(getDownloadUrl);
  const query = useQuery({
    queryKey: ["library", userId],
    queryFn: async () => {
      const [rights, files] = await Promise.all([
        supabase
          .from("download_entitlements")
          .select(
            "id, product_id, max_downloads, download_count, expires_at, revoked_at, order_items(title, orders(status))",
          )
          .eq("user_id", userId)
          .is("revoked_at", null)
          .order("created_at", { ascending: false }),
        loadFiles(),
      ]);
      if (rights.error) throw rights.error;
      const now = Date.now();
      return rights.data
        .filter((r) => {
          const orderItems = r.order_items as unknown as {
            orders: { status: string } | null;
          } | null;
          return (
            orderItems?.orders?.status === "paid" &&
            (r.expires_at === null || new Date(r.expires_at).getTime() > now)
          );
        })
        .map((r) => ({ ...r, files: files.filter((f) => f.product_id === r.product_id) }));
    },
  });
  const download = useMutation({
    mutationFn: async (data: { entitlementId: string; fileId: string }) => {
      const res = await getUrl({ data });
      if (!res.ok) throw new UserError(res.error);
      window.location.assign(res.url);
    },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => qc.invalidateQueries({ queryKey: ["library"] }),
  });
  return (
    <>
      <PageTitle title="Ma bibliothèque" />
      <div className="mt-6">
        <QueryView query={query}>
          {(rows) =>
            rows.length === 0 ? (
              <Empty title="Votre bibliothèque est vide">
                Les produits apparaissent ici après un paiement confirmé.
              </Empty>
            ) : (
              <ul className="divide-y border-y">
                {rows.map((r) => (
                  <li key={r.id} className="space-y-3 py-5">
                    <p className="font-bold">{r.order_items.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {r.max_downloads - r.download_count} téléchargement(s) restant(s)
                    </p>
                    {r.files.length === 0 && (
                      <p className="text-sm">Aucun fichier disponible pour le moment.</p>
                    )}
                    {r.files.map((f) => (
                      <Button
                        key={f.id}
                        variant="outline"
                        disabled={download.isPending || r.download_count >= r.max_downloads}
                        onClick={() => download.mutate({ entitlementId: r.id, fileId: f.id })}
                      >
                        Télécharger {f.file_name}
                      </Button>
                    ))}
                  </li>
                ))}
              </ul>
            )
          }
        </QueryView>
      </div>
    </>
  );
}
