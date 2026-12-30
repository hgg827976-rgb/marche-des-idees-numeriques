import type { ReactNode } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/site/ui";
import { type Cv, type CvEducation, type CvExperience, emptyEducation, emptyExperience } from "@/lib/cv";

export interface CvFormProps {
  cv: Cv;
  onChange: (cv: Cv) => void;
  disabled?: boolean;
}

function Group({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <section className="border-t pt-6">
      <h2 className="text-xl font-extrabold">{title}</h2>
      {intro && <p className="mt-1 text-sm text-muted-foreground">{intro}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </section>
  );
}

/** Rubriques du CV. Les textes rédigés par l'IA arrivent dans ces mêmes champs et restent modifiables. */
export function CvForm({ cv, onChange, disabled = false }: CvFormProps) {
  const set = (patch: Partial<Cv>) => onChange({ ...cv, ...patch });
  const setExp = (id: string, patch: Partial<CvExperience>) => set({ experiences: cv.experiences.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const setEdu = (id: string, patch: Partial<CvEducation>) => set({ education: cv.education.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-8">
      <legend className="sr-only">Contenu du CV</legend>
      <Group title="Vos coordonnées">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prénom et nom">{(id) => <Input id={id} autoComplete="name" maxLength={120} value={cv.fullName} onChange={(e) => set({ fullName: e.target.value })} />}</Field>
          <Field label="Poste recherché">{(id) => <Input id={id} maxLength={120} placeholder="Assistante administrative" value={cv.jobTitle} onChange={(e) => set({ jobTitle: e.target.value })} />}</Field>
          <Field label="E-mail">{(id) => <Input id={id} type="email" autoComplete="email" maxLength={120} value={cv.email} onChange={(e) => set({ email: e.target.value })} />}</Field>
          <Field label="Téléphone">{(id) => <Input id={id} type="tel" autoComplete="tel" maxLength={40} value={cv.phone} onChange={(e) => set({ phone: e.target.value })} />}</Field>
          <Field label="Ville">{(id) => <Input id={id} autoComplete="address-level2" maxLength={120} value={cv.city} onChange={(e) => set({ city: e.target.value })} />}</Field>
          <Field label="Lien (facultatif)">{(id) => <Input id={id} inputMode="url" maxLength={160} placeholder="linkedin.com/in/…" value={cv.link} onChange={(e) => set({ link: e.target.value })} />}</Field>
        </div>
      </Group>

      <Group title="Expériences" intro="Commencez par la plus récente. Des notes rapides suffisent si vous utilisez l’IA.">
        {cv.experiences.map((x, i) => (
          <div key={x.id} role="group" aria-label={`Expérience ${i + 1}`} className="space-y-4 rounded-lg bg-secondary p-4">
            <div className="flex items-center justify-between">
              <p className="font-bold">Expérience {i + 1}</p>
              <Button type="button" variant="ghost" size="icon" aria-label={`Retirer l’expérience ${i + 1}`} onClick={() => set({ experiences: cv.experiences.filter((e) => e.id !== x.id) })}><Trash2 /></Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Poste occupé">{(id) => <Input id={id} className="bg-card" maxLength={120} value={x.role} onChange={(e) => setExp(x.id, { role: e.target.value })} />}</Field>
              <Field label="Entreprise">{(id) => <Input id={id} className="bg-card" maxLength={120} value={x.company} onChange={(e) => setExp(x.id, { company: e.target.value })} />}</Field>
              <Field label="Début">{(id) => <Input id={id} className="bg-card" maxLength={30} placeholder="mars 2022" value={x.start} onChange={(e) => setExp(x.id, { start: e.target.value })} />}</Field>
              <Field label="Fin">{(id) => <Input id={id} className="bg-card" maxLength={30} placeholder="aujourd’hui" value={x.end} onChange={(e) => setExp(x.id, { end: e.target.value })} />}</Field>
            </div>
            <Field label="Missions" hint="Une mission par ligne.">
              {(id) => <Textarea id={id} className="bg-card" rows={5} maxLength={1500} placeholder={"accueil clients, téléphone\nfacturation et relances"} value={x.details} onChange={(e) => setExp(x.id, { details: e.target.value })} />}
            </Field>
          </div>
        ))}
        {cv.experiences.length < 8 && <Button type="button" variant="outline" onClick={() => set({ experiences: [...cv.experiences, emptyExperience()] })}><Plus /> Ajouter une expérience</Button>}
      </Group>

      <Group title="Formations">
        {cv.education.map((x, i) => (
          <div key={x.id} role="group" aria-label={`Formation ${i + 1}`} className="grid gap-4 rounded-lg bg-secondary p-4 sm:grid-cols-2">
            <div className="flex items-center justify-between sm:col-span-2">
              <p className="font-bold">Formation {i + 1}</p>
              <Button type="button" variant="ghost" size="icon" aria-label={`Retirer la formation ${i + 1}`} onClick={() => set({ education: cv.education.filter((e) => e.id !== x.id) })}><Trash2 /></Button>
            </div>
            <Field label="Diplôme ou formation">{(id) => <Input id={id} className="bg-card" maxLength={120} value={x.degree} onChange={(e) => setEdu(x.id, { degree: e.target.value })} />}</Field>
            <Field label="École ou organisme">{(id) => <Input id={id} className="bg-card" maxLength={120} value={x.school} onChange={(e) => setEdu(x.id, { school: e.target.value })} />}</Field>
            <Field label="Année">{(id) => <Input id={id} className="bg-card" maxLength={30} value={x.year} onChange={(e) => setEdu(x.id, { year: e.target.value })} />}</Field>
          </div>
        ))}
        {cv.education.length < 6 && <Button type="button" variant="outline" onClick={() => set({ education: [...cv.education, emptyEducation()] })}><Plus /> Ajouter une formation</Button>}
      </Group>

      <Group title="Compétences et profil">
        <Field label="Compétences" hint="Séparées par des virgules.">{(id) => <Textarea id={id} rows={3} maxLength={800} placeholder="Excel, facturation, accueil" value={cv.skills} onChange={(e) => set({ skills: e.target.value })} />}</Field>
        <Field label="Langues" hint="Séparées par des virgules.">{(id) => <Input id={id} maxLength={300} placeholder="Français (langue maternelle), néerlandais (B1)" value={cv.languages} onChange={(e) => set({ languages: e.target.value })} />}</Field>
        <Field label="Centres d’intérêt (facultatif)">{(id) => <Input id={id} maxLength={300} value={cv.interests} onChange={(e) => set({ interests: e.target.value })} />}</Field>
        <Field label="Présentation" hint="Deux à quatre phrases. Vous pouvez laisser l’IA la rédiger.">{(id) => <Textarea id={id} rows={5} maxLength={1500} value={cv.summary} onChange={(e) => set({ summary: e.target.value })} />}</Field>
      </Group>
    </fieldset>
  );
}
