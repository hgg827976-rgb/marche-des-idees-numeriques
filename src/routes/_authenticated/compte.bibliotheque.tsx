import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, PageTitle, QueryView } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage, formatDate, formatSize, UserError } from "@/lib/format";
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
      <PageTitle
        title="Ma bibliothèque"
        intro="Retrouvez les fichiers de vos commandes payées. Chaque téléchargement est sécurisé et soumis à la limite indiquée."
      />
      <div className="mt-6">
        <QueryView query={query}>
          {(rows) =>
            rows.length === 0 ? (
              <Empty title="Votre bibliothèque est vide">
                Les produits apparaissent ici après un paiement confirmé.
              </Empty>
            ) : (
              <ul className="grid gap-4">
                {rows.map((r) => (
                  <li key={r.id}>
                    <Card className="rounded-2xl p-5 shadow-sm sm:p-6">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <h2 className="text-lg font-bold">{r.order_items.title}</h2>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {r.max_downloads - r.download_count} téléchargement(s) restant(s)
                            {r.expires_at ? ` · Accès jusqu’au ${formatDate(r.expires_at)}` : ""}
                          </p>
                        </div>
                        {r.download_count >= r.max_downloads && (
                          <span className="shrink-0 rounded-full bg-warning-soft px-3 py-1 text-xs font-semibold text-warning">
                            Limite atteinte
                          </span>
                        )}
                      </div>
                      {r.files.length === 0 ? (
                        <p className="mt-5 rounded-xl bg-secondary p-4 text-sm text-muted-foreground">
                          Aucun fichier n’est disponible pour ce produit pour le moment.
                          Contactez-nous si vous pensez qu’il s’agit d’une erreur.
                        </p>
                      ) : (
                        <ul className="mt-5 divide-y rounded-xl border">
                          {r.files.map((f) => {
                            const isDownloading =
                              download.isPending && download.variables?.entitlementId === r.id;
                            return (
                              <li
                                key={f.id}
                                className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between sm:px-4"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                                    <FileText className="size-5" aria-hidden="true" />
                                  </span>
                                  <div className="min-w-0">
                                    <p className="break-all text-sm font-semibold">{f.file_name}</p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                      {formatSize(f.size_bytes)}
                                    </p>
                                  </div>
                                </div>
                                <Button
                                  variant="outline"
                                  className="shrink-0"
                                  disabled={isDownloading || r.download_count >= r.max_downloads}
                                  onClick={() =>
                                    download.mutate({ entitlementId: r.id, fileId: f.id })
                                  }
                                >
                                  <Download aria-hidden="true" />
                                  {isDownloading ? "Préparation…" : "Télécharger"}
                                </Button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </Card>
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
