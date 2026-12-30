import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Circle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Choice, Field, Pill } from "@/components/site/ui";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { EBOOK_ACCESS, EBOOK_AI_USE, EBOOK_CATEGORY_ID, EBOOK_LANGUAGES, EBOOK_LEVELS, EBOOK_LICENSES, EBOOK_PROTECTIONS, type Ebook, ebookChecklist, isValidIsbn, parseEbook } from "@/lib/ebook";
import { UserError, errorMessage } from "@/lib/format";

const BUCKET = "product-media";
const MAX_PREVIEW = 20 * 1024 * 1024;

/** Lit les champs `ebook-*` du formulaire produit. */
export function readEbook(f: FormData): Ebook {
  const get = (k: string) => String(f.get(`ebook-${k}`) ?? "").trim();
  const isbn = get("isbn");
  if (isbn && !isValidIsbn(isbn)) throw new UserError("Cet ISBN n’est pas valide. Vérifiez les chiffres ou laissez le champ vide.");
  const pages = get("pages");
  return parseEbook({
    ...Object.fromEntries(["subtitle", "authors", "authorBio", "publisher", "edition", "publicationDate", "language", "otherFormats", "level", "audience", "prerequisites", "toc", "license", "protection", "updates", "aiUse"].map((k) => [k, get(k)])),
    pages: pages ? Number(pages) : null,
    isbn,
    accessibility: f.getAll("ebook-accessibility").map(String),
    rightsConfirmed: f.get("ebook-rights") === "on",
  });
}

function Pick({ name, label, hint, value, options }: { name: string; label: string; hint?: string; value: string; options: readonly { value: string; label: string }[] }) {
  const [v, setV] = useState(value);
  return (
    <Field label={label} {...(hint ? { hint } : {})}>
      {(id) => <><Choice id={id} value={v} onChange={setV} options={options} /><input type="hidden" name={`ebook-${name}`} value={v} /></>}
    </Field>
  );
}

export interface EbookFieldsProps {
  value: unknown;
}
/** Champs propres aux ebooks, affichés dans le formulaire produit. */
export function EbookFields({ value }: EbookFieldsProps) {
  const e = parseEbook(value);
  return (
    <div className="space-y-5 rounded-lg bg-secondary p-4 sm:p-5 [&_input:not([type=checkbox])]:bg-card [&_textarea]:bg-card [&_button[role=combobox]]:bg-card">
      <div>
        <h2 className="text-xl font-extrabold">Détails de l’ebook</h2>
        <p className="mt-1 text-sm text-muted-foreground">Les champs marqués * sont exigés avant la mise en ligne. Vous pouvez enregistrer un brouillon incomplet.</p>
      </div>
      <Field label="Sous-titre">{(id) => <Input id={id} name="ebook-subtitle" maxLength={160} defaultValue={e.subtitle} />}</Field>
      <Field label="Auteur(s) *">{(id) => <Input id={id} name="ebook-authors" maxLength={200} defaultValue={e.authors} />}</Field>
      <Field label="Présentation de l’auteur" hint="Expérience réelle en lien avec le sujet.">{(id) => <Textarea id={id} name="ebook-authorBio" rows={3} maxLength={1200} defaultValue={e.authorBio} />}</Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Pick name="language" label="Langue *" value={e.language} options={EBOOK_LANGUAGES} />
        <Field label="Nombre de pages">{(id) => <Input id={id} name="ebook-pages" type="number" min={1} max={5000} step={1} defaultValue={e.pages ?? ""} />}</Field>
        <Field label="Autres formats inclus">{(id) => <Input id={id} name="ebook-otherFormats" maxLength={80} placeholder="EPUB, MOBI" defaultValue={e.otherFormats} />}</Field>
        <Field label="ISBN" hint="Facultatif : 10 ou 13 chiffres.">{(id) => <Input id={id} name="ebook-isbn" maxLength={20} inputMode="numeric" defaultValue={e.isbn} />}</Field>
        <Field label="Éditeur">{(id) => <Input id={id} name="ebook-publisher" maxLength={120} defaultValue={e.publisher} />}</Field>
        <Field label="Date de parution">{(id) => <Input id={id} name="ebook-publicationDate" type="date" defaultValue={e.publicationDate} />}</Field>
        <Field label="Édition">{(id) => <Input id={id} name="ebook-edition" maxLength={60} placeholder="2e édition" defaultValue={e.edition} />}</Field>
        <Pick name="level" label="Niveau" value={e.level} options={EBOOK_LEVELS} />
      </div>
      <Field label="Sommaire *" hint="Un chapitre par ligne.">{(id) => <Textarea id={id} name="ebook-toc" rows={7} maxLength={5000} defaultValue={e.toc} />}</Field>
      <Field label="À qui s’adresse cet ebook ?">{(id) => <Textarea id={id} name="ebook-audience" rows={2} maxLength={600} defaultValue={e.audience} />}</Field>
      <Field label="Prérequis">{(id) => <Input id={id} name="ebook-prerequisites" maxLength={400} placeholder="Aucun, ou logiciel nécessaire" defaultValue={e.prerequisites} />}</Field>
      <Pick name="license" label="Licence" value={e.license} options={EBOOK_LICENSES} />
      <Pick name="protection" label="Protection du fichier" value={e.protection} options={EBOOK_PROTECTIONS} />
      <Pick name="aiUse" label="Usage de l’IA" value={e.aiUse} options={EBOOK_AI_USE} />
      <Field label="Mises à jour">{(id) => <Input id={id} name="ebook-updates" maxLength={300} placeholder="Ce que l’acheteur recevra en cas de nouvelle édition" defaultValue={e.updates} />}</Field>
      <fieldset>
        <legend className="text-sm font-medium">Accessibilité</legend>
        <p className="mt-1 text-xs text-muted-foreground">Cochez uniquement ce que vous avez vérifié dans le fichier.</p>
        <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
          {EBOOK_ACCESS.map((a) => (
            <label key={a.value} className="flex min-h-11 items-center gap-3 text-sm"><Checkbox name="ebook-accessibility" value={a.value} defaultChecked={e.accessibility.includes(a.value)} />{a.label}</label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-3 text-sm font-medium"><Checkbox name="ebook-rights" className="mt-0.5" defaultChecked={e.rightsConfirmed} />Je confirme détenir les droits nécessaires pour vendre ce texte et ses images. *</label>
    </div>
  );
}

/** Convertit l'image en JPEG de 1 600 px maximum : fichier léger et sans données de localisation. */
async function toJpeg(file: File): Promise<Blob> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new UserError("Choisissez une image JPG, PNG ou WebP.");
  if (file.size > 25 * 1024 * 1024) throw new UserError("L’image doit peser moins de 25 Mo.");
  const image = await createImageBitmap(file).catch(() => { throw new UserError("Cette image ne peut pas être lue."); });
  if (image.width < 400 || image.height < 400) throw new UserError("L’image est trop petite : 400 pixels minimum de chaque côté.");
  const ratio = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * ratio);
  canvas.height = Math.round(image.height * ratio);
  const context = canvas.getContext("2d");
  if (!context) throw new UserError("Cette image ne peut pas être préparée.");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new UserError("Cette image ne peut pas être préparée."))), "image/jpeg", 0.86));
}

type Kind = "cover_path" | "preview_path";
export interface EbookMediaProps {
  product: Tables<"products">;
  locked?: boolean;
  admin?: boolean;
}
/** Couverture, extrait et état d'avancement de la fiche enregistrée. */
export function EbookMedia({ product: p, locked = false, admin = false }: EbookMediaProps) {
  const qc = useQueryClient();
  const urls = useQuery({
    queryKey: ["product-media", p.id, p.cover_path, p.preview_path],
    queryFn: async () => {
      const sign = async (path: string | null) => (path ? ((await supabase.storage.from(BUCKET).createSignedUrl(path, 3600)).data?.signedUrl ?? null) : null);
      return { cover: await sign(p.cover_path), preview: await sign(p.preview_path) };
    },
  });
  const files = useQuery({
    queryKey: ["product-files", p.id, "count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("product_files").select("id", { count: "exact", head: true }).eq("product_id", p.id).eq("is_active", true);
      if (error) throw error;
      return count ?? 0;
    },
  });
  const change = useMutation({
    mutationFn: async ({ kind, file }: { kind: Kind; file: File | null }) => {
      let path: string | null = null;
      if (file) {
        if (kind === "preview_path" && (file.type !== "application/pdf" || file.size > MAX_PREVIEW)) throw new UserError("L’extrait doit être un PDF de 20 Mo maximum.");
        const body = kind === "cover_path" ? await toJpeg(file) : file;
        path = `${p.id}/${crypto.randomUUID()}.${kind === "cover_path" ? "jpg" : "pdf"}`;
        const up = await supabase.storage.from(BUCKET).upload(path, body, { contentType: kind === "cover_path" ? "image/jpeg" : "application/pdf" });
        if (up.error) throw new UserError("Le fichier n’a pas pu être envoyé. Réessayez.");
      }
      const patch = kind === "cover_path" ? { cover_path: path } : { preview_path: path };
      const { data, error } = await supabase.from("products").update({ ...patch, ...(admin ? {} : { status: "draft" as const }) }).eq("id", p.id).select("id").maybeSingle();
      if (error || !data) {
        if (path) await supabase.storage.from(BUCKET).remove([path]);
        throw error ?? new UserError("Ce produit ne peut plus être modifié.");
      }
      const old = p[kind];
      if (old) await supabase.storage.from(BUCKET).remove([old]);
    },
    onSuccess: async () => { toast.success("Fiche mise à jour"); await qc.invalidateQueries(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const checks = ebookChecklist(p, files.data ?? 0);
  const done = checks.filter((c) => c.done).length;
  const blocked = checks.some((c) => c.required && !c.done);
  const pick = (kind: Kind, accept: string, label: string) => (
    <Field label={change.isPending && change.variables.kind === kind ? "Envoi en cours…" : label}>
      {(id) => <Input id={id} type="file" accept={accept} disabled={change.isPending} onChange={(e) => { const file = e.target.files?.[0]; if (file) change.mutate({ kind, file }); e.target.value = ""; }} />}
    </Field>
  );
  if (p.category_id !== EBOOK_CATEGORY_ID) return null;
  return (
    <div className="space-y-10">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold">Fiche complète : {done} sur {checks.length}</h2>
          <Pill tone={blocked ? "warning" : "success"}>{blocked ? "Éléments obligatoires manquants" : "Prête à être mise en ligne"}</Pill>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">Selon la dernière version enregistrée.</p>
        <ul className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          {checks.map((c) => (
            <li key={c.label} className="flex items-start gap-2">
              {c.done ? <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
              <span><span className="sr-only">{c.done ? "Fait : " : "À compléter : "}</span>{c.label}{c.required && !c.done && <strong className="text-warning"> (obligatoire)</strong>}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="text-xl font-extrabold">Couverture et extrait</h2>
        <p className="mt-1 text-sm text-muted-foreground">Visibles par tous une fois l’ebook en ligne.</p>
        <div className="mt-4 grid gap-6 sm:grid-cols-2">
          <div className="space-y-3">
            {urls.data?.cover && <img src={urls.data.cover} alt={`Couverture de ${p.title}`} className="h-64 w-full rounded-md bg-secondary object-contain" />}
            {!locked && pick("cover_path", "image/jpeg,image/png,image/webp", p.cover_path ? "Remplacer la couverture" : "Ajouter la couverture (format vertical conseillé)")}
            {!locked && p.cover_path && <Button type="button" variant="ghost" size="sm" disabled={change.isPending} onClick={() => change.mutate({ kind: "cover_path", file: null })}>Retirer la couverture</Button>}
          </div>
          <div className="space-y-3">
            {urls.data?.preview && <Button asChild variant="outline"><a href={urls.data.preview} target="_blank" rel="noreferrer">Ouvrir l’extrait</a></Button>}
            {!locked && pick("preview_path", "application/pdf", p.preview_path ? "Remplacer l’extrait" : "Ajouter un extrait gratuit (PDF)")}
            {!locked && <p className="text-xs text-muted-foreground">N’envoyez que quelques pages, jamais l’ebook entier.</p>}
            {!locked && p.preview_path && <Button type="button" variant="ghost" size="sm" disabled={change.isPending} onClick={() => change.mutate({ kind: "preview_path", file: null })}>Retirer l’extrait</Button>}
          </div>
        </div>
      </section>
    </div>
  );
}
