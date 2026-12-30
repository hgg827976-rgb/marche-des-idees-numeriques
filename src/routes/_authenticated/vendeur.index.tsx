import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, Clock3, CircleX, FilePlus2, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Choice,
  Field,
  Notice,
  PageTitle,
  QueryView,
  Stat,
  StatusPill,
} from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { PagedList, Row } from "@/components/site/paged-list";
import { useAction, usePaged } from "@/hooks/use-data";
import { COUNTRIES, errorMessage, formatPrice, UserError } from "@/lib/format";
import { applyAsSeller } from "@/lib/shop.functions";

type CountryCode = (typeof COUNTRIES)[number]["code"];
type SellerStats = {
  draft: number;
  pending: number;
  approved: number;
  rejected: number;
  sales: number;
};

function isCountryCode(value: string): value is CountryCode {
  return COUNTRIES.some((country) => country.code === value);
}

function readSellerStats(value: Json): SellerStats {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Les statistiques vendeur sont indisponibles.");
  }
  const keys = ["draft", "pending", "approved", "rejected", "sales"] as const;
  const stat = (key: (typeof keys)[number]) => {
    const count = value[key];
    if (typeof count !== "number" || !Number.isFinite(count)) {
      throw new Error(`La statistique « ${key} » est indisponible.`);
    }
    return count;
  };
  return {
    draft: stat("draft"),
    pending: stat("pending"),
    approved: stat("approved"),
    rejected: stat("rejected"),
    sales: stat("sales"),
  };
}

export const Route = createFileRoute("/_authenticated/vendeur/")({ component: Seller });
function Seller() {
  const { userId } = Route.useRouteContext();
  const query = useQuery({
    queryKey: ["seller-application", userId],
    queryFn: async () => {
      const [apps, seller] = await Promise.all([
        supabase
          .from("seller_applications")
          .select("shop_name, status, admin_note")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(1),
        supabase.from("sellers").select("*").eq("user_id", userId).maybeSingle(),
      ]);
      if (apps.error) throw apps.error;
      if (seller.error) throw seller.error;
      return { app: apps.data[0] ?? null, seller: seller.data };
    },
  });
  return (
    <div>
      <PageTitle
        title="Espace vendeur"
        intro="Les ventes et les versements aux créateurs ne sont pas encore actifs."
      />
      <div className="mt-8">
        <QueryView query={query}>
          {({ app: a, seller }) =>
            seller ? (
              seller.status === "active" ? (
                <Dashboard seller={seller} />
              ) : (
                <Notice tone="warning">
                  Votre espace vendeur est suspendu. Contactez-nous pour en savoir plus.
                </Notice>
              )
            ) : (
              <div className="space-y-8">
                {a && (
                  <Card className="rounded-2xl p-5 shadow-sm sm:p-6">
                    <div className="flex items-start gap-4">
                      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                        {a.status === "rejected" ? (
                          <CircleX aria-hidden="true" />
                        ) : a.status === "approved" ? (
                          <BadgeCheck aria-hidden="true" />
                        ) : (
                          <Clock3 aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h2 className="font-bold">
                            {a.status === "rejected"
                              ? "Demande à compléter"
                              : a.status === "approved"
                                ? "Demande acceptée"
                                : "Demande envoyée"}
                          </h2>
                          <StatusPill status={a.status} />
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                          Boutique : {a.shop_name}
                        </p>
                        <p className="mt-3 text-sm leading-relaxed">
                          {a.status === "pending"
                            ? "Votre dossier est en cours d’examen. Vous pouvez revenir ici pour suivre son statut."
                            : a.status === "approved"
                              ? "Votre demande est acceptée. L’accès vendeur sera disponible lorsque votre espace sera activé."
                              : "Consultez le retour de l’équipe, mettez à jour votre dossier si nécessaire, puis soumettez une nouvelle demande."}
                        </p>
                        {a.admin_note && (
                          <p className="mt-4 rounded-xl bg-secondary p-4 text-sm leading-relaxed">
                            <strong>Retour de l’équipe :</strong> {a.admin_note}
                          </p>
                        )}
                      </div>
                    </div>
                  </Card>
                )}
                {(!a || a.status === "rejected") && <Apply />}
              </div>
            )
          }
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
      return readSellerStats(data);
    },
  });
  const list = usePaged(["seller-products", seller.id], (from, to) =>
    supabase
      .from("products")
      .select("id, title, price_cents, status", { count: "exact" })
      .eq("seller_id", seller.id)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, to),
  );
  const save = useAction(
    (f: FormData) =>
      supabase
        .from("sellers")
        .update({
          display_name: String(f.get("name")).trim(),
          bio: String(f.get("bio")).trim(),
          country,
        })
        .eq("id", seller.id),
    "Profil enregistré",
  );
  return (
    <div className="space-y-12">
      <Notice>
        Vous pouvez préparer vos fiches et les soumettre à validation. Les ventes et les versements
        ne sont pas encore activés.
      </Notice>
      <QueryView query={stats}>
        {(s) => (
          <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-3 lg:grid-cols-5">
            <Stat label="Brouillons" value={s.draft} />
            <Stat label="En examen" value={s.pending} />
            <Stat label="Approuvés" value={s.approved} />
            <Stat label="À corriger" value={s.rejected} />
            <Stat label="Ventes enregistrées" value={s.sales} />
          </div>
        )}
      </QueryView>
      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">Mes produits</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Suivez chaque fiche et son état de validation.
            </p>
          </div>
          <Button asChild>
            <Link to="/vendeur/produits/$id" params={{ id: "nouveau" }}>
              <FilePlus2 /> Nouveau produit
            </Link>
          </Button>
        </div>
        <PagedList list={list} empty="Aucun produit">
          {(p) => (
            <Row
              main={
                <Link
                  to="/vendeur/produits/$id"
                  params={{ id: p.id }}
                  className="hover:text-primary"
                >
                  {p.title}
                </Link>
              }
              sub={formatPrice(p.price_cents)}
              aside={<StatusPill status={p.status} />}
            />
          )}
        </PagedList>
      </section>
      <Card className="rounded-2xl p-5 shadow-sm sm:p-6">
        <form
          className="max-w-2xl space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(new FormData(e.currentTarget));
          }}
        >
          <div>
            <h2 className="text-xl font-extrabold">Profil vendeur</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Ces informations présentent votre boutique aux visiteurs.
            </p>
          </div>
          <Field label="Nom de la boutique">
            {(id) => (
              <Input
                id={id}
                name="name"
                required
                minLength={2}
                maxLength={60}
                defaultValue={seller.display_name}
              />
            )}
          </Field>
          <Field label="Présentation">
            {(id) => (
              <Textarea id={id} name="bio" maxLength={600} rows={4} defaultValue={seller.bio} />
            )}
          </Field>
          <Field label="Pays">
            {(id) => (
              <Choice
                id={id}
                value={country}
                onChange={setCountry}
                options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))}
              />
            )}
          </Field>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Enregistrement…" : "Enregistrer le profil"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
function Apply() {
  const qc = useQueryClient();
  const apply = useServerFn(applyAsSeller);
  const [country, setCountry] = useState<CountryCode>("BE");
  const m = useMutation({
    mutationFn: async (f: FormData) => {
      const get = (k: string) => String(f.get(k) ?? "").trim();
      const res = await apply({
        data: {
          shop_name: get("shop_name"),
          country,
          legal_status: get("legal_status"),
          vat_number: get("vat_number"),
          website: get("website"),
          description: get("description"),
        },
      });
      if (!res.ok) throw new UserError(res.error);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["seller-application"] }),
  });
  return (
    <Card className="rounded-2xl p-5 shadow-sm sm:p-6">
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          m.mutate(new FormData(e.currentTarget));
        }}
      >
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
            <Store aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xl font-extrabold">Présentez votre boutique</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              Une demande complète aide l’équipe à comprendre votre activité et les ressources que
              vous souhaitez proposer.
            </p>
          </div>
        </div>
        <Field label="Nom de la boutique">
          {(id) => (
            <Input
              id={id}
              name="shop_name"
              required
              minLength={2}
              maxLength={60}
              autoComplete="organization"
            />
          )}
        </Field>
        <Field label="Pays">
          {(id) => (
            <Choice
              id={id}
              value={country}
              onChange={(value) => {
                if (isCountryCode(value)) setCountry(value);
              }}
              options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))}
            />
          )}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Statut juridique (facultatif)">
            {(id) => <Input id={id} name="legal_status" maxLength={120} />}
          </Field>
          <Field label="Numéro de TVA (facultatif)">
            {(id) => <Input id={id} name="vat_number" maxLength={40} autoComplete="off" />}
          </Field>
        </div>
        <Field
          label="Site web (facultatif)"
          hint="Saisissez une adresse complète commençant par https://."
        >
          {(id) => <Input id={id} name="website" type="url" placeholder="https://exemple.be" />}
        </Field>
        <Field
          label="Votre activité et vos produits"
          hint="Décrivez ce que vous souhaitez proposer (20 à 1 500 caractères)."
        >
          {(id) => (
            <Textarea
              id={id}
              name="description"
              required
              minLength={20}
              maxLength={1500}
              rows={6}
            />
          )}
        </Field>
        {m.isError && (
          <p
            role="alert"
            className="rounded-lg bg-destructive/10 p-3 text-sm font-medium text-destructive"
          >
            {errorMessage(m.error)}
          </p>
        )}
        <Button type="submit" size="lg" disabled={m.isPending}>
          {m.isPending ? "Envoi de la demande…" : "Envoyer la demande"}
        </Button>
      </form>
    </Card>
  );
}
