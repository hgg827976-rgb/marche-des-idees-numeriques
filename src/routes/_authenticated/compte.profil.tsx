import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Choice, Field, PageTitle, QueryView } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { COUNTRIES, errorMessage } from "@/lib/format";
import { meQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/compte/profil")({ component: Profile });
function Profile() {
  const me = useQuery(meQuery);
  return <QueryView query={me}>{(m) => (m ? <Form id={m.id} email={m.email} name={m.displayName} country={m.country ?? ""} /> : null)}</QueryView>;
}
function Form(p: { id: string; email: string; name: string; country: string }) {
  const qc = useQueryClient();
  const [name, setName] = useState(p.name);
  const [country, setCountry] = useState(p.country);
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("profiles").update({ display_name: name.trim(), country: country || null }).eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Profil enregistré"); return qc.invalidateQueries({ queryKey: ["me"] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const exportData = useMutation({
    mutationFn: async () => {
      const results = await Promise.all([
        supabase.from("profiles").select("*").eq("id", p.id),
        supabase.from("orders").select("*, order_items(*)").eq("user_id", p.id),
        supabase.from("download_entitlements").select("*").eq("user_id", p.id),
        supabase.from("download_logs").select("*").eq("user_id", p.id),
        supabase.from("seller_applications").select("*").eq("user_id", p.id),
        supabase.from("cart_recovery_consents").select("*").eq("user_id", p.id),
      ]);
      for (const r of results) if (r.error) throw r.error;
      const [profil, commandes, acces, telechargements, demandes, panier] = results.map((r) => r.data);
      const url = URL.createObjectURL(new Blob([JSON.stringify({ profil, commandes, acces, telechargements, demandes, panier }, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "mes-donnees-digitalmarket.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="max-w-md">
      <PageTitle title="Mon profil" intro={p.email} />
      <form className="mt-6 space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Nom affiché">{(id) => <Input id={id} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Pays">{(id) => <Choice id={id} value={country} onChange={setCountry} options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))} />}</Field>
        <Button type="submit" disabled={save.isPending}>Enregistrer</Button>
      </form>
      <h2 className="mt-12 text-xl font-extrabold">Mes données</h2>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="outline" disabled={exportData.isPending} onClick={() => exportData.mutate()}>Exporter mes données</Button>
        <Button asChild variant="outline"><Link to="/contact" search={{ sujet: "donnees" }}>Demander la suppression</Link></Button>
      </div>
    </div>
  );
}
