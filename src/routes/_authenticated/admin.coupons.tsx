import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Confirm } from "@/components/site/confirm";
import { PagedList, Row } from "@/components/site/paged-list";
import { Choice, Field, PageTitle } from "@/components/site/ui";
import { useAction, usePaged } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import { formatDate, formatPrice, parsePrice } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin/coupons")({ component: Coupons });
function Coupons() {
  const [type, setType] = useState("percent");
  const [n, setN] = useState(0);
  const list = usePaged(["admin", "coupons"], (a, b) => supabase.from("coupons").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id").range(a, b));
  const toggle = useAction((v: { id: string; on: boolean }) => supabase.from("coupons").update({ is_active: v.on }).eq("id", v.id), "Coupon mis à jour");
  const del = useAction((id: string) => supabase.from("coupons").delete().eq("id", id), "Coupon supprimé");
  const add = useAction((v: { code: string; percent_off: number | null; amount_off_cents: number | null; expires_at: string | null; max_redemptions: number | null }) => supabase.from("coupons").insert(v), "Coupon créé", () => setN((x) => x + 1));
  const submit = (f: FormData) => {
    const raw = String(f.get("value"));
    const value = type === "percent" ? Number(raw) : parsePrice(raw);
    if (!value || value <= 0 || (type === "percent" && (value > 100 || !Number.isInteger(value)))) return void toast.error("Vérifiez la valeur de la remise.");
    const end = String(f.get("end"));
    add.mutate({ code: String(f.get("code")).trim().toUpperCase(), percent_off: type === "percent" ? value : null, amount_off_cents: type === "percent" ? null : value, expires_at: end ? new Date(`${end}T23:59:59`).toISOString() : null, max_redemptions: Number(f.get("max")) || null });
  };
  return (
    <div className="max-w-3xl">
      <PageTitle title="Coupons" />
      <form key={n} className="my-8 grid gap-4 rounded-lg bg-secondary p-5 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }}>
        <Field label="Code" hint="3 à 30 lettres, chiffres ou tirets.">{(id) => <Input id={id} name="code" required pattern="[A-Za-z0-9_\-]{3,30}" className="bg-card uppercase" />}</Field>
        <Field label="Type de remise">{(id) => <Choice id={id} value={type} onChange={setType} options={[{ value: "percent", label: "Pourcentage" }, { value: "amount", label: "Montant en euros" }]} />}</Field>
        <Field label={type === "percent" ? "Remise en %" : "Remise en €"}>{(id) => <Input id={id} name="value" required inputMode="decimal" className="bg-card" />}</Field>
        <Field label="Dernier jour (facultatif)">{(id) => <Input id={id} name="end" type="date" className="bg-card" />}</Field>
        <Field label="Utilisations maximum (facultatif)">{(id) => <Input id={id} name="max" type="number" min={1} className="bg-card" />}</Field>
        <div className="flex items-end"><Button type="submit" disabled={add.isPending}>Créer le coupon</Button></div>
      </form>
      <PagedList list={list} empty="Aucun coupon">
        {(c) => <Row main={c.code} sub={`${c.percent_off ? `${c.percent_off} %` : formatPrice(c.amount_off_cents ?? 0)} · utilisé ${c.redemption_count}${c.max_redemptions ? `/${c.max_redemptions}` : ""} fois · ${c.expires_at ? `jusqu’au ${formatDate(c.expires_at)}` : "sans limite de date"}`} aside={
          <><Switch aria-label={`Activer ${c.code}`} checked={c.is_active} onCheckedChange={(on) => toggle.mutate({ id: c.id, on })} />
            <Confirm title={`Supprimer ${c.code} ?`} text="Les commandes passées gardent leur remise." action="Supprimer" onConfirm={() => del.mutate(c.id)} trigger={<Button variant="ghost" size="sm">Supprimer</Button>} /></>
        } />}
      </PagedList>
    </div>
  );
}
