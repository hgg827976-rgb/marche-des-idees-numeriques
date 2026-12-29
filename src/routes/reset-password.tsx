import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Loading, Notice } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import { UserError, errorMessage } from "@/lib/format";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Nouveau mot de passe", "Choisissez un nouveau mot de passe pour votre compte.", { noindex: true }),
  component: Reset,
});
function Reset() {
  const navigate = useNavigate();
  const [state, setState] = useState<"wait" | "ready" | "invalid">("wait");
  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setState("ready");
    const { data } = supabase.auth.onAuthStateChange((e) => e === "PASSWORD_RECOVERY" && setState("ready"));
    const t = setTimeout(() => setState((s) => (s === "wait" ? "invalid" : s)), 3000);
    return () => { clearTimeout(t); data.subscription.unsubscribe(); };
  }, []);
  const m = useMutation({
    mutationFn: async (password: string) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw new UserError("Le mot de passe n’a pas été modifié. Demandez un nouveau lien ou choisissez un mot de passe plus sûr.");
    },
    onSuccess: async () => { toast.success("Mot de passe modifié"); await navigate({ to: "/compte" }); },
  });
  return (
    <div className="shell max-w-md py-12 md:py-20">
      <h1 className="text-3xl font-extrabold">Nouveau mot de passe</h1>
      <div className="mt-6">
        {state === "wait" ? <Loading /> : state === "invalid" ? (
          <Notice tone="warning">Ce lien n’est plus valable. <Link to="/auth" className="font-semibold underline">Demandez-en un nouveau</Link>.</Notice>
        ) : (
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); m.mutate(String(new FormData(e.currentTarget).get("password"))); }}>
            <Field label="Nouveau mot de passe" hint="8 caractères minimum.">{(id) => <Input id={id} name="password" type="password" minLength={8} required autoComplete="new-password" />}</Field>
            {m.isError && <p role="alert" className="text-sm font-medium text-destructive">{errorMessage(m.error)}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={m.isPending}>Enregistrer</Button>
          </form>
        )}
      </div>
    </div>
  );
}
