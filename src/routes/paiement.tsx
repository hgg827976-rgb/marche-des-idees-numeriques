import { useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Choice, Empty, Field, Loading, Notice, PageTitle } from "@/components/site/ui";
import { useCartProducts } from "@/hooks/use-cart-products";
import { supabase } from "@/integrations/supabase/client";
import { cart } from "@/lib/cart";
import { COUNTRIES, errorMessage, formatPrice, UserError } from "@/lib/format";
import { meQuery, settingsQuery } from "@/lib/queries";
import { createOrder } from "@/lib/shop.functions";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/paiement")({
  head: () =>
    pageHead("Commande", "Vérifiez votre commande et donnez les accords nécessaires.", {
      noindex: true,
    }),
  component: Checkout,
});

type Country = (typeof COUNTRIES)[number]["code"];
interface Quote {
  subtotal_cents: number;
  discount_cents: number;
  total_cents: number;
}

function Checkout() {
  const { ids, products, query } = useCartProducts();
  const me = useQuery(meQuery);
  const { data: settings } = useQuery(settingsQuery);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const submit = useServerFn(createOrder);
  const [country, setCountry] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState("");
  const [terms, setTerms] = useState(false);
  const [supply, setSupply] = useState(false);
  const [waiver, setWaiver] = useState(false);
  // Un même panier envoyé deux fois ne crée qu'une seule commande.
  const [clientToken] = useState(() => crypto.randomUUID());
  const selected = country || me.data?.country || "";
  const unavailableProducts = products.filter((product) => !product.purchasable);

  const fetchQuote = async (code: string) => {
    const { data, error } = await supabase.rpc("quote_order", {
      _product_ids: ids,
      _coupon_code: code,
    });
    if (error) throw error;
    return data as unknown as Quote;
  };
  const quote = useQuery({
    queryKey: ["quote", ids, coupon],
    queryFn: () => fetchQuote(coupon),
    enabled: Boolean(me.data) && ids.length > 0,
    retry: false,
  });
  const applyCoupon = useMutation({
    mutationFn: () => fetchQuote(couponInput.trim()),
    onSuccess: () => {
      setCoupon(couponInput.trim());
      if (couponInput.trim()) toast.success("Code promo appliqué");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const order = useMutation({
    mutationFn: async () => {
      const res = await submit({
        data: {
          productIds: ids,
          coupon,
          country: selected as Country,
          clientToken,
          acceptTerms: terms,
          immediateSupply: supply,
          waiverAck: waiver,
        },
      });
      if (!res.ok) throw new UserError(res.error);
      return res.id;
    },
    onSuccess: async (id) => {
      cart.clear();
      await qc.invalidateQueries({ queryKey: ["orders"] });
      await navigate({ to: "/compte/commandes/$id", params: { id } });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (order.isPending || order.isSuccess)
    return (
      <div className="shell">
        <Loading />
      </div>
    );
  if (ids.length === 0)
    return (
      <div className="shell py-16">
        <Empty title="Votre panier est vide">
          <Button asChild className="mt-3">
            <Link to="/catalogue">Parcourir le catalogue</Link>
          </Button>
        </Empty>
      </div>
    );
  if (me.isPending || query.isPending)
    return (
      <div className="shell">
        <Loading />
      </div>
    );
  if (!me.data)
    return (
      <div className="shell py-16">
        <Empty title="Connectez-vous pour commander">
          Votre compte conserve vos commandes et votre bibliothèque. Votre panier reste enregistré.
          <div className="mt-4">
            <Button asChild>
              <Link to="/auth" search={{ redirect: "/paiement" }}>
                Se connecter ou créer un compte
              </Link>
            </Button>
          </div>
        </Empty>
      </div>
    );

  const ready =
    terms && supply && waiver && selected && quote.isSuccess && unavailableProducts.length === 0;
  return (
    <div className="shell max-w-5xl py-10 md:py-14">
      <PageTitle title="Commande" />
      {settings?.["payment_mode"] === "disabled" && (
        <div className="mt-6">
          <Notice tone="warning">
            <strong>Le paiement n’est pas encore ouvert.</strong> Vous pouvez enregistrer une
            commande de test. Elle restera en attente, rien ne sera débité et aucun fichier ne sera
            livré.
          </Notice>
        </div>
      )}
      {unavailableProducts.length > 0 && (
        <div className="mt-6">
          <Notice tone="warning">
            Cette commande contient un produit de démonstration ou un produit qui n’est pas encore
            ouvert à la vente. Retirez-le du panier pour continuer.
          </Notice>
        </div>
      )}
      <form
        className="mt-8 grid gap-10 lg:grid-cols-[1fr_22rem]"
        onSubmit={(e) => {
          e.preventDefault();
          order.mutate();
        }}
      >
        <div className="space-y-10">
          <section className="space-y-5">
            <h2 className="text-xl font-extrabold">Vos informations</h2>
            <p className="text-sm">
              Compte : <strong className="break-all">{me.data.email}</strong>
            </p>
            <Field
              label="Pays de facturation"
              hint="Le pays servira à déterminer la TVA applicable."
            >
              {(id) => (
                <Choice
                  id={id}
                  value={selected}
                  onChange={setCountry}
                  options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))}
                />
              )}
            </Field>
          </section>
          <section className="space-y-4">
            <h2 className="text-xl font-extrabold">Vos accords</h2>
            <Agree checked={terms} onChange={setTerms}>
              J’ai lu et j’accepte les{" "}
              <Link to="/cgv" target="_blank" className="font-medium text-primary underline">
                conditions générales de vente
              </Link>
              .
            </Agree>
            <Agree checked={supply} onChange={setSupply}>
              Je demande expressément la fourniture du contenu numérique dès la confirmation du
              paiement, avant la fin du délai de rétractation.
            </Agree>
            <Agree checked={waiver} onChange={setWaiver}>
              Je reconnais perdre mon droit de rétractation dès que la fourniture commence, lorsque
              la loi applicable le prévoit.{" "}
              <Link
                to="/remboursement"
                target="_blank"
                className="font-medium text-primary underline"
              >
                En savoir plus
              </Link>
            </Agree>
          </section>
        </div>
        <aside className="h-fit rounded-lg bg-secondary p-6">
          <h2 className="text-xl font-extrabold">Récapitulatif</h2>
          <ul className="mt-4 space-y-3 text-sm">
            {products.map((p) => (
              <li key={p.id} className="flex justify-between gap-4">
                <span>{p.title}</span>
                <span className="shrink-0 tabular-nums">{formatPrice(p.priceCents)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex gap-2">
            <Input
              aria-label="Code promo"
              placeholder="Code promo"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              className="bg-card uppercase placeholder:normal-case"
              maxLength={30}
            />
            <Button
              type="button"
              variant="outline"
              disabled={applyCoupon.isPending}
              onClick={() => applyCoupon.mutate()}
            >
              Appliquer
            </Button>
          </div>
          {quote.isError && (
            <p role="alert" className="mt-4 text-sm font-medium text-destructive">
              {errorMessage(quote.error)}
            </p>
          )}
          {quote.data && (
            <dl className="mt-5 space-y-2 border-t border-input pt-4 text-sm tabular-nums">
              <div className="flex justify-between">
                <dt>Sous-total</dt>
                <dd>{formatPrice(quote.data.subtotal_cents)}</dd>
              </div>
              {quote.data.discount_cents > 0 && (
                <div className="flex justify-between">
                  <dt>Remise ({coupon.toUpperCase()})</dt>
                  <dd>−{formatPrice(quote.data.discount_cents)}</dd>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(quote.data.total_cents)}</dd>
              </div>
            </dl>
          )}
          <Button
            type="submit"
            size="lg"
            className="mt-5 w-full whitespace-normal"
            disabled={!ready}
          >
            {settings?.["payment_mode"] === "disabled"
              ? "Enregistrer la commande de test"
              : "Commander avec obligation de paiement"}
          </Button>
          {!ready && !quote.isError && (
            <p className="mt-2 text-xs text-muted-foreground">
              Choisissez votre pays et donnez les trois accords pour continuer.
            </p>
          )}
        </aside>
      </form>
    </div>
  );
}

const Agree = ({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (c: boolean) => void;
  children: ReactNode;
}) => (
  <label className="flex items-start gap-3 text-sm leading-relaxed">
    <Checkbox className="mt-1" checked={checked} onCheckedChange={(c) => onChange(c === true)} />
    <span>{children}</span>
  </label>
);
