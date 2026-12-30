import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { ArticleDraft } from "@/lib/articles";
import { LICENSES } from "@/lib/articles";
import { type FreeImage, importFreeImage, searchFreeImages } from "@/lib/articles.functions";
import { errorMessage, UserError } from "@/lib/format";
import { Choice, Field, Notice } from "./ui";

const BUCKET = "article-media";
export type CoverFields = Pick<ArticleDraft, "coverPath" | "coverImageUrl" | "coverImageAlt" | "coverCaption" | "coverCredit" | "coverLicense" | "coverSourceUrl">;

/** Recadre en 16:9 et compresse ; WebP quand le navigateur sait l'écrire, sinon JPEG. */
async function render(image: ImageBitmap, width: number, focus: string): Promise<Blob> {
  const height = Math.round((width * 9) / 16);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new UserError("Cette image ne peut pas être préparée.");
  const scale = Math.max(width / image.width, height / image.height);
  const w = image.width * scale;
  const h = image.height * scale;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, (width - w) / 2, (height - h) * (focus === "haut" ? 0 : focus === "bas" ? 1 : 0.5), w, h);
  const to = (type: string) => new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.82));
  const webp = await to("image/webp");
  const blob = webp?.type === "image/webp" ? webp : await to("image/jpeg");
  if (!blob) throw new UserError("Cette image ne peut pas être préparée.");
  return blob;
}

/** Envoie l'image et sa version légère, et rend son emplacement. */
export async function uploadCover(guideId: string, file: Blob, focus: string): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new UserError("Choisissez une image JPG, PNG ou WebP.");
  if (file.size > 25 * 1024 * 1024) throw new UserError("L’image doit peser moins de 25 Mo.");
  const image = await createImageBitmap(file).catch(() => { throw new UserError("Cette image ne peut pas être lue."); });
  if (image.width < 600 || image.height < 300) throw new UserError("L’image est trop petite : 600 × 300 pixels minimum.");
  const [full, small] = [await render(image, 1600, focus), await render(image, 800, focus)];
  const ext = full.type === "image/webp" ? "webp" : "jpg";
  const base = `${guideId}/${crypto.randomUUID()}`;
  for (const [path, body] of [[`${base}.${ext}`, full], [`${base}-800.${ext}`, small]] as const) {
    const up = await supabase.storage.from(BUCKET).upload(path, body, { contentType: body.type });
    if (up.error) throw new UserError("L’image n’a pas pu être envoyée. Réessayez.");
  }
  return `${base}.${ext}`;
}

/** Adresse temporaire réservée à l'équipe : l'image d'un brouillon n'est pas publique. */
export function useCoverPreview(path: string | null, fallback: string): string {
  const { data } = useQuery({
    queryKey: ["article-cover", path],
    enabled: Boolean(path),
    staleTime: 30 * 60_000,
    queryFn: async () => (await supabase.storage.from(BUCKET).createSignedUrl(path!, 3600)).data?.signedUrl ?? "",
  });
  return path ? (data ?? "") : fallback;
}

export interface ArticleCoverProps {
  guideId: string;
  value: CoverFields;
  onChange: (patch: Partial<CoverFields>) => void;
  imagePrompt?: string;
  visualIdeas?: string[];
  searchHint?: string;
}
/** Image principale : envoi, bibliothèque libre de droits, description, crédit et licence. */
export function ArticleCover({ guideId, value: v, onChange, imagePrompt = "", visualIdeas = [], searchHint = "" }: ArticleCoverProps) {
  const [focus, setFocus] = useState("centre");
  const [q, setQ] = useState(searchHint);
  const [open, setOpen] = useState(false);
  const search = useServerFn(searchFreeImages);
  const load = useServerFn(importFreeImage);
  const preview = useCoverPreview(v.coverPath, v.coverImageUrl);
  const upload = useMutation({
    mutationFn: (file: File) => uploadCover(guideId, file, focus),
    onSuccess: (coverPath) => {
      onChange({ coverPath, coverImageUrl: "", coverCredit: "", coverLicense: "", coverSourceUrl: "" });
      toast.success("Image importée. Indiquez son crédit et sa licence, puis enregistrez.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const find = useMutation({ mutationFn: (text: string) => search({ data: { q: text } }), onError: (e) => toast.error(errorMessage(e)) });
  const pick = useMutation({
    mutationFn: async (img: FreeImage) => {
      const res = await load({ data: { id: img.id } });
      if ("error" in res) throw new UserError(res.error);
      const bytes = Uint8Array.from(atob(res.base64), (c) => c.charCodeAt(0));
      return { path: await uploadCover(guideId, new Blob([bytes], { type: res.type }), focus), image: res.image };
    },
    onSuccess: ({ path, image }) => {
      onChange({ coverPath: path, coverImageUrl: "", coverCredit: `${image.creator}, « ${image.title} »`.slice(0, 300), coverLicense: image.license, coverSourceUrl: image.pageUrl, coverImageAlt: "" });
      setOpen(false);
      toast.success("Image ajoutée avec son crédit. Décrivez-la, puis enregistrez.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const busy = upload.isPending || pick.isPending;
  const known = LICENSES.some((l) => l.value === v.coverLicense);
  return (
    <section className="space-y-4" aria-label="Image principale">
      <h3 className="text-lg font-bold">Image principale</h3>
      {preview && <img src={preview} alt={v.coverImageAlt || "Aperçu de l’image principale"} className="aspect-[16/9] w-full max-w-md rounded-lg border bg-secondary object-cover" />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={busy ? "Import en cours…" : preview ? "Remplacer l’image" : "Importer une image"} hint="JPG, PNG ou WebP. Recadrée en 16:9 et allégée automatiquement.">
          {(id) => <Input id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload.mutate(f); e.target.value = ""; }} />}
        </Field>
        <Field label="Partie à garder au recadrage" hint="À choisir avant l’import.">
          {(id) => <Choice id={id} value={focus} onChange={setFocus} options={[{ value: "haut", label: "Haut" }, { value: "centre", label: "Centre" }, { value: "bas", label: "Bas" }]} />}
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={busy} aria-expanded={open} onClick={() => setOpen(!open)}>Chercher une image libre de droits</Button>
        {(v.coverPath || v.coverImageUrl) && <Button type="button" variant="ghost" disabled={busy} onClick={() => onChange({ coverPath: null, coverImageUrl: "", coverImageAlt: "", coverCaption: "", coverCredit: "", coverLicense: "", coverSourceUrl: "" })}>Retirer l’image</Button>}
      </div>
      {open && (
        <div className="space-y-4 rounded-lg bg-secondary p-4">
          <div className="flex gap-2">
            <Input type="search" aria-label="Rechercher une image libre" placeholder="Mots en anglais de préférence : robot, laptop…" className="bg-card" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (q.trim().length > 1) find.mutate(q.trim()); } }} />
            <Button type="button" disabled={find.isPending || q.trim().length < 2} onClick={() => find.mutate(q.trim())}>{find.isPending ? "Recherche…" : "Rechercher"}</Button>
          </div>
          {find.data?.error && <Notice tone="warning">{find.data.error}</Notice>}
          {find.data && !find.data.error && find.data.items.length === 0 && <p className="text-sm text-muted-foreground">Aucune image trouvée. Essayez un mot anglais plus général.</p>}
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {find.data?.items.map((i) => (
              <li key={i.id} className="min-w-0">
                <button type="button" disabled={busy} onClick={() => pick.mutate(i)} className="block w-full text-left focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:opacity-60">
                  <img src={i.thumb} alt={i.title} loading="lazy" className="aspect-[16/9] w-full rounded-md bg-card object-cover" />
                  <span className="mt-1 block truncate text-xs font-semibold">{i.title}</span>
                </button>
                <a href={i.pageUrl} target="_blank" rel="noreferrer" className="block truncate text-xs text-primary hover:underline">{i.license}, {i.creator}</a>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Bibliothèque Openverse, licences autorisant l’usage commercial et la modification. Vérifiez la page d’origine avant de publier, surtout si une personne ou une marque est visible.</p>
        </div>
      )}
      {!preview && (imagePrompt || visualIdeas.length > 0) && (
        <div className="space-y-3 rounded-lg border p-4">
          <p className="text-sm font-bold">Idées de visuel</p>
          {visualIdeas.length > 0 && <ul className="list-disc pl-5 text-sm">{visualIdeas.map((x) => <li key={x}>{x}</li>)}</ul>}
          {imagePrompt && <>
            <Textarea readOnly rows={4} aria-label="Consigne pour créer une illustration" value={imagePrompt} />
            <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(imagePrompt).then(() => toast.success("Consigne copiée"), () => toast.error("Copie impossible : sélectionnez le texte."))}>Copier la consigne</Button>
            <p className="text-xs text-muted-foreground">Aucune image n’a été créée. Utilisez cette consigne dans l’outil de votre choix, puis importez le résultat.</p>
          </>}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Description de l’image (texte alternatif)" hint="Dites ce que l’on voit, pour les personnes qui ne voient pas l’image.">{(id) => <Input id={id} maxLength={200} value={v.coverImageAlt} onChange={(e) => onChange({ coverImageAlt: e.target.value })} />}</Field></div>
        <Field label="Crédit" hint="Auteur ou titulaire des droits.">{(id) => <Input id={id} maxLength={300} value={v.coverCredit} onChange={(e) => onChange({ coverCredit: e.target.value })} />}</Field>
        <Field label="Licence ou autorisation">{(id) => <Choice id={id} value={v.coverLicense} onChange={(x) => onChange({ coverLicense: x })} placeholder="Choisir" options={[...LICENSES, ...(v.coverLicense && !known ? [{ value: v.coverLicense, label: v.coverLicense }] : [])]} />}</Field>
        <Field label="Légende (facultatif)">{(id) => <Input id={id} maxLength={300} value={v.coverCaption} onChange={(e) => onChange({ coverCaption: e.target.value })} />}</Field>
        <Field label="Page d’origine (facultatif)">{(id) => <Input id={id} type="url" placeholder="https://" value={v.coverSourceUrl} onChange={(e) => onChange({ coverSourceUrl: e.target.value })} />}</Field>
      </div>
    </section>
  );
}
