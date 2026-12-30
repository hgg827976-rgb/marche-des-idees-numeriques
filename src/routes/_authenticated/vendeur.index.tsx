import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Choice, Field, Notice, PageTitle, QueryView, Stat, StatusPill } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { PagedList, Row } from "@/components/site/paged-list";
import { useAction, usePaged } from "@/hooks/use-data";
import { COUNTRIES, errorMessage, formatPrice, UserError } from "@/lib/format";
import { applyAsSeller } from "@/lib/shop.functions";

export const Route = createFileRoute("/_authenticated/vendeur/")({ component: Seller });
function Seller() {
  const { userId } = Route.useRouteContext();
  const query = useQuery({
    queryKey: ["seller-application", userId],
    queryFn: async () => {
      const [apps, seller] = await Promise.all([
        supabase.from("seller_applications").select("shop_name, status, admin_note").eq("user_id", userId).order("created_at", { ascending: false }).limit(1),
        supabase.from("sellers").select("*").eq("user_id", userId).maybeSingle(),
      ]);
      if (apps.error) throw apps.error;
      if (seller.error) throw seller.error;
      return { app: apps.data[0] ?? null, seller: seller.data };
    },
  });
  return (
    <div>
      <PageTitle title="Espace vendeur" intro="Les ventes et les versements aux créateurs ne sont pas encore actifs." />
      <div className="mt-8">
        <QueryView query={query}>
          {({ app: a, seller }) => seller ? (seller.status === "active" ? <Dashboard seller={seller} /> : <Notice tone="warning">Votre espace vendeur est suspendu. Contactez-nous pour en savoir plus.</Notice>) : (
            <div className="space-y-8">
              {a && <div className="rounded-lg bg-secondary p-6"><p className="flex justify-between gap-4 font-bold">{a.shop_name}<StatusPill status={a.status} /></p>{a.admin_note && <p className="mt-3 text-sm">{a.admin_note}</p>}</div>}
              {(!a || a.status === "rejected") && <Apply />}
            </div>
          )}
        </QueryView>
      </div>
    </div>
  );
}
function Dashboard({ seller }: { seller: Tables<"sellers"> }) {
  const [country, setCountry] = useState(seller.country);
  const stats = useQuery({
    queryKey: ["seller-stats", seller.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("seller_stats");
      if (error) throw error;
      return data as Record<string, number>;
    },
  });
  const list = usePaged(["seller-products", seller.id], (from, to) => supabase.from("products").select("id, title, price_cents, status", { count: "exact" }).eq("seller_id", seller.id).order("created_at", { ascending: false }).order("id").range(from, to));
  const save = useAction((f: FormData) => supabase.from("sellers").update({ display_name: String(f.get("name")).trim(), bio: String(f.get("bio")).trim(), country }).eq("id", seller.id), "Profil enregistré");
  return (
    <div className="space-y-12">
      <QueryView query={stats}>
        {(s) => <div className="grid grid-cols-2 gap-6 sm:grid-cols-4"><Stat label="Brouillons" value={s["draft"]} /><Stat label="En examen" value={s["pending"]} /><Stat label="Approuvés" value={s["approved"]} /><Stat label="Ventes" value={s["sales"]} /></div>}
      </QueryView>
      <section>
        <div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-xl font-extrabold">Mes produits</h2><Button asChild><Link to="/vendeur/produits/$id" params={{ id: "nouveau" }}>Nouveau produit</Link></Button></div>
        <PagedList list={list} empty="Aucun produit">{(p) => <Row main={<Link to="/vendeur/produits/$id" params={{ id: p.id }} className="hover:text-primary">{p.title}</Link>} sub={formatPrice(p.price_cents)} aside={<StatusPill status={p.status} />} />}</PagedList>
      </section>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
        <h2 className="text-xl font-extrabold">Profil vendeur</h2>
        <Field label="Nom de la boutique">{(id) => <Input id={id} name="name" required minLength={2} maxLength={60} defaultValue={seller.display_name} />}</Field>
        <Field label="Présentation">{(id) => <Textarea id={id} name="bio" maxLength={600} rows={4} defaultValue={seller.bio} />}</Field>
        <Field label="Pays">{(id) => <Choice id={id} value={country} onChange={setCountry} options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))} />}</Field>
        <Button type="submit" disabled={save.isPending}>Enregistrer</Button>
      </form>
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
