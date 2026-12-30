import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { errorMessage } from "@/lib/format";

/** Le panier n'est enregistré côté serveur qu'avec l'accord explicite de la personne. */
export function CartReminder({ userId, ids }: { userId: string; ids: string[] }) {
  const qc = useQueryClient();
  const key = ["cart-consent", userId];
  const { data: consent } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.from("cart_recovery_consents").select("product_ids").eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (on: boolean) => {
      const { error } = on
        ? await supabase.from("cart_recovery_consents").upsert({ user_id: userId, product_ids: ids, consented_at: new Date().toISOString() })
        : await supabase.from("cart_recovery_consents").delete().eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: (_d, on) => {
      toast.success(on ? "Votre accord est enregistré" : "Votre accord est retiré");
      return qc.invalidateQueries({ queryKey: key });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const saved = consent?.product_ids.join();
  const current = ids.join();
  useEffect(() => {
    if (saved === undefined || saved === current) return;
    void supabase
      .from("cart_recovery_consents")
      .update({ product_ids: current ? current.split(",") : [], updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .then(({ error }) => error && console.error("Panier non synchronisé", error.message));
  }, [saved, current, userId]);

  if (!ids.length) return null;
  return (
    <label className="mt-6 flex items-start gap-3 rounded-md border p-4 text-sm">
      <Checkbox className="mt-0.5" checked={Boolean(consent)} disabled={save.isPending || consent === undefined} onCheckedChange={(c) => save.mutate(c === true)} />
      <span>
        J’accepte que mon panier soit conservé et de recevoir un rappel par e-mail si je ne termine pas ma commande.
        <span className="mt-1 block text-muted-foreground">Facultatif. L’envoi de rappels n’est pas encore actif. Vous pouvez retirer votre accord ici à tout moment.</span>
      </span>
    </label>
  );
}
