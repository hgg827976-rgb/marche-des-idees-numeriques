import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Choice, Empty, Field, PageTitle } from "@/components/site/ui";
import { UserError, errorMessage } from "@/lib/format";
import { sendContact } from "@/lib/shop.functions";
import { pageHead } from "@/lib/seo";

const TOPICS = [
  { value: "question", label: "Question générale" },
  { value: "commande", label: "Une commande" },
  { value: "vendeur", label: "Devenir vendeur" },
  { value: "donnees", label: "Mes données personnelles" },
  { value: "autre", label: "Autre sujet" },
] as const;
type Topic = (typeof TOPICS)[number]["value"];

export const Route = createFileRoute("/contact")({
  validateSearch: z.object({ sujet: z.string().optional().catch(undefined) }),
  head: () => pageHead("Contact", "Posez une question à DigitalMarket sur une commande, vos données ou l’espace vendeur.", { path: "/contact" }),
  component: Contact,
});

function Contact() {
  const { sujet } = Route.useSearch();
  const send = useServerFn(sendContact);
  const [topic, setTopic] = useState<string>(TOPICS.find((t) => t.value === sujet)?.value ?? "question");
  const m = useMutation({
    mutationFn: async (f: FormData) => {
      const get = (k: string) => String(f.get(k) ?? "");
      const res = await send({ data: { name: get("name"), email: get("email"), message: get("message"), trap: get("societe_site"), topic: topic as Topic } });
      if (!res.ok) throw new UserError("Votre message n’a pas pu être enregistré. Réessayez.");
    },
  });
  return (
    <div className="shell max-w-2xl py-10 md:py-14">
      <PageTitle title="Contact" intro="Votre message est enregistré et transmis au responsable du site." />
      <div className="mt-8">
        {m.isSuccess ? (
          <Empty title="Votre message est enregistré">Le responsable du site pourra vous répondre à l’adresse indiquée.</Empty>
        ) : (
          <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (!m.isPending) m.mutate(new FormData(e.currentTarget)); }}>
            <Field label="Nom">{(id) => <Input id={id} name="name" required maxLength={100} autoComplete="name" />}</Field>
            <Field label="E-mail">{(id) => <Input id={id} name="email" type="email" required maxLength={200} autoComplete="email" />}</Field>
            <Field label="Sujet">{(id) => <Choice id={id} value={topic} onChange={setTopic} options={TOPICS} />}</Field>
            <Field label="Message" hint="10 caractères minimum.">{(id) => <Textarea id={id} name="message" required minLength={10} maxLength={4000} rows={7} />}</Field>
            <div className="hidden" aria-hidden="true"><label>Ne pas remplir<input name="societe_site" tabIndex={-1} autoComplete="off" /></label></div>
            {m.isError && <p role="alert" className="text-sm font-medium text-destructive">{errorMessage(m.error)}</p>}
            <Button type="submit" size="lg" disabled={m.isPending}>{m.isPending ? "Envoi…" : "Envoyer le message"}</Button>
          </form>
        )}
      </div>
    </div>
  );
}
