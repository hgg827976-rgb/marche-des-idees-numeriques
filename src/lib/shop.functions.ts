import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };
const say = (e: { code?: string; message: string }) => {
  if (e.code === "P0001") return e.message;
  console.error("[shop]", e.code, e.message);
  return "Une erreur est survenue. Réessayez dans un instant.";
};

export const createOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        productIds: z.array(z.uuid()).min(1).max(50),
        coupon: z.string().max(30),
        country: z.enum(["BE", "FR", "LU", "CH"]),
        clientToken: z.uuid(),
        acceptTerms: z.boolean(),
        immediateSupply: z.boolean(),
        waiverAck: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<Result<{ id: string }>> => {
    const { data: products, error: productError } = await context.supabase
      .from("products")
      .select("id, is_demo")
      .in("id", data.productIds);
    if (productError) return { ok: false, error: say(productError) };
    if (products.some((product) => product.is_demo))
      return {
        ok: false,
        error: "Les produits de démonstration ne sont pas disponibles à l’achat.",
      };
    const { data: res, error } = await context.supabase.rpc("create_order", {
      _product_ids: data.productIds,
      _coupon_code: data.coupon,
      _country: data.country,
      _client_token: data.clientToken,
      _accept_terms: data.acceptTerms,
      _immediate_supply: data.immediateSupply,
      _waiver_ack: data.waiverAck,
    });
    if (error) return { ok: false, error: say(error) };
    const order = z
      .object({ id: z.string(), order_number: z.number(), created: z.boolean() })
      .parse(res);
    if (order.created) {
      const { notifyOwner } = await import("@lovable.dev/email-js");
      await notifyOwner(
        {
          subject: `DigitalMarket : nouvelle commande n° ${order.order_number}`,
          text: `La commande n° ${order.order_number} vient d'être enregistrée avec le statut « en attente ».\nAucun paiement n'a été encaissé à ce stade.\n\nConsultez-la dans Administration > Commandes.`,
        },
        { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `order-${order.id}` },
      );
    }
    return { ok: true, id: order.id };
  });

export const getDownloadUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ entitlementId: z.uuid(), fileId: z.uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<Result<{ url: string }>> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const unavailable = { ok: false as const, error: "Ce fichier n’est pas disponible." };
    // Lecture sous l'identité du client : la base ne renvoie que ses propres droits.
    const { data: right } = await context.supabase
      .from("download_entitlements")
      .select("product_id")
      .eq("id", data.entitlementId)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!right) return unavailable;
    const { data: file } = await supabaseAdmin
      .from("product_files")
      .select("storage_path, file_name")
      .eq("id", data.fileId)
      .eq("product_id", right.product_id)
      .maybeSingle();
    if (!file) return unavailable;
    // Le lien est signé avant le décompte : une panne du stockage ne coûte pas un téléchargement.
    const { data: signed, error } = await supabaseAdmin.storage
      .from("product-files")
      .createSignedUrl(file.storage_path, 60, { download: file.file_name });
    if (error) {
      console.error("[download]", error.message);
      return unavailable;
    }
    const { data: verdict, error: consumeError } = await supabaseAdmin.rpc("consume_download", {
      _user_id: context.userId,
      _entitlement_id: data.entitlementId,
      _file_id: data.fileId,
    });
    if (consumeError) return { ok: false, error: say(consumeError) };
    if (verdict === "ok") return { ok: true, url: signed.signedUrl };
    const reasons: Record<string, string> = {
      not_paid: "La commande liée n’est pas payée.",
      revoked: "Cet accès a été retiré à la suite d’un remboursement.",
      expired: "Cet accès a expiré.",
      limit_reached: "La limite de téléchargements est atteinte. Contactez-nous pour la rétablir.",
    };
    return { ok: false, error: reasons[verdict] ?? unavailable.error };
  });

/** Fichiers des produits possédés : le client n'a aucun accès direct aux chemins de stockage. */
export const getMyFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: rights, error } = await context.supabase
      .from("download_entitlements")
      .select("product_id, expires_at, revoked_at, order_items(order_id, orders(status))")
      .eq("user_id", context.userId)
      .is("revoked_at", null);
    if (error) throw error;
    const now = Date.now();
    const paidProductIds = rights
      .filter((right) => {
        const orderItems = right.order_items as unknown as {
          orders: { status: string } | null;
        } | null;
        return (
          right.revoked_at === null &&
          (right.expires_at === null || new Date(right.expires_at).getTime() > now) &&
          orderItems?.orders?.status === "paid"
        );
      })
      .map((right) => right.product_id);
    if (paidProductIds.length === 0) return [];
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: files, error: e2 } = await supabaseAdmin
      .from("product_files")
      .select("id, product_id, file_name, size_bytes")
      .eq("is_active", true)
      .in("product_id", [...new Set(paidProductIds)]);
    if (e2) throw e2;
    return files;
  });

export const applyAsSeller = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        shop_name: z.string().trim().min(2).max(60),
        country: z.enum(["BE", "FR", "LU", "CH"]),
        legal_status: z.string().trim().max(120),
        vat_number: z.string().trim().max(40),
        website: z.union([z.literal(""), z.url({ protocol: /^https?$/ })]),
        description: z.string().trim().min(20).max(1500),
      })
      .parse(d),
  )
  .handler(async ({ data, context }): Promise<Result<object>> => {
    const { data: created, error } = await context.supabase
      .from("seller_applications")
      .insert({ ...data, user_id: context.userId })
      .select("id")
      .single();
    if (error?.code === "23505")
      return { ok: false, error: "Une demande est déjà en cours d’examen." };
    if (error) return { ok: false, error: say(error) };
    const { notifyOwner } = await import("@lovable.dev/email-js");
    await notifyOwner(
      {
        subject: "DigitalMarket : nouvelle demande vendeur",
        text: `Boutique : ${data.shop_name}\nPays : ${data.country}\n\n${data.description}\n\nÀ examiner dans Administration > Demandes.`,
      },
      { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `seller-app-${created.id}` },
    );
    return { ok: true };
  });

export const sendContact = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(1).max(100),
        email: z.email().max(200),
        topic: z.enum(["question", "commande", "vendeur", "donnees", "autre"]),
        message: z.string().trim().min(10).max(4000),
        trap: z.string().max(200),
      })
      .parse(d),
  )
  .handler(async ({ data: { trap, ...row } }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const id = crypto.randomUUID();
    const { error } = await supabaseAdmin.from("contact_messages").insert({ id, ...row });
    if (error) {
      console.error("[contact]", error.message);
      return { ok: false };
    }
    if (trap) return { ok: true };
    const { notifyOwner } = await import("@lovable.dev/email-js");
    await notifyOwner(
      {
        subject: "DigitalMarket : nouveau message de contact",
        text: `Nom : ${row.name}\nE-mail : ${row.email}\nSujet : ${row.topic}\n\n${row.message}`,
        replyTo: row.email,
      },
      { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `contact-${id}` },
    );
    return { ok: true };
  });
