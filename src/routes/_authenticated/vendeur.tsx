import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Choice, Field, Notice, PageTitle, QueryView, StatusPill } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRIES, errorMessage, UserError } from "@/lib/format";
import { applyAsSeller } from "@/lib/shop.functions";

export const Route = createFileRoute("/_authenticated/vendeur")({
  head: () => ({ meta: [{ title: "Espace vendeur | DigitalMarket" }, { name: "robots", content: "noindex" }] }),
  component: Seller,
});
function Seller() {
  const { userId } = Route.useRouteContext();
  const query = useQuery({
    queryKey: ["seller-application", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("seller_applications").select("shop_name, status, admin_note").eq("user_id", userId).order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      return data[0] ?? null;
    },
  });
  return (
    <div className="shell max-w-2xl py-10">
      <PageTitle title="Espace vendeur" intro="Les ventes et les versements aux créateurs ne sont pas encore actifs." />
      <div className="mt-8">
        <QueryView query={query}>
          {(a) => (
            <div className="space-y-8">
              {a && <div className="rounded-lg bg-secondary p-6"><p className="flex justify-between gap-4 font-bold">{a.shop_name}<StatusPill status={a.status} /></p>{a.admin_note && <p className="mt-3 text-sm">{a.admin_note}</p>}</div>}
              {a?.status === "approved" && <Notice>Votre demande est approuvée. La soumission de produits n’est pas encore ouverte.</Notice>}
              {(!a || a.status === "rejected") && <Apply />}
            </div>
          )}
        </QueryView>
      </div>
    </div>
  );
}
function Apply() {
  const qc = useQueryClient();
  const apply = useServerFn(applyAsSeller);
  const [country, setCountry] = useState<string>("BE");
  const m = useMutation({
    mutationFn: async (f: FormData) => {
      const get = (k: string) => String(f.get(k) ?? "").trim();
      const res = await apply({ data: { shop_name: get("shop_name"), country: country as "BE", legal_status: get("legal_status"), vat_number: get("vat_number"), website: get("website"), description: get("description") } });
      if (!res.ok) throw new UserError(res.error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["seller-application"] }),
  });
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); m.mutate(new FormData(e.currentTarget)); }}>
      <Field label="Nom de la boutique">{(id) => <Input id={id} name="shop_name" required minLength={2} maxLength={60} />}</Field>
      <Field label="Pays">{(id) => <Choice id={id} value={country} onChange={setCountry} options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))} />}</Field>
      <Field label="Statut juridique (facultatif)">{(id) => <Input id={id} name="legal_status" maxLength={120} />}</Field>
      <Field label="Numéro de TVA (facultatif)">{(id) => <Input id={id} name="vat_number" maxLength={40} />}</Field>
      <Field label="Site web (facultatif)">{(id) => <Input id={id} name="website" type="url" placeholder="https://" />}</Field>
      <Field label="Vos produits" hint="20 caractères minimum.">{(id) => <Textarea id={id} name="description" required minLength={20} maxLength={1500} rows={6} />}</Field>
      {m.isError && <p role="alert" className="text-sm font-medium text-destructive">{errorMessage(m.error)}</p>}
      <Button type="submit" size="lg" disabled={m.isPending}>Envoyer la demande</Button>
    </form>
  );
}
