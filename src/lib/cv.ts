import { z } from "zod";

export const CV_TEMPLATES = [
  { value: "moderne", label: "Moderne" },
  { value: "classique", label: "Classique" },
] as const;

const short = z.string().trim().max(120);
export const cvExperienceSchema = z.object({
  id: z.string().min(1).max(40),
  role: short,
  company: short,
  start: z.string().trim().max(30),
  end: z.string().trim().max(30),
  details: z.string().trim().max(1500),
});
export const cvEducationSchema = z.object({
  id: z.string().min(1).max(40),
  degree: short,
  school: short,
  year: z.string().trim().max(30),
});
export const cvSchema = z.object({
  template: z.enum(["moderne", "classique"]),
  fullName: short,
  email: short,
  phone: z.string().trim().max(40),
  city: short,
  link: z.string().trim().max(160),
  jobTitle: short,
  summary: z.string().trim().max(1500),
  experiences: z.array(cvExperienceSchema).max(8),
  education: z.array(cvEducationSchema).max(6),
  skills: z.string().trim().max(800),
  languages: z.string().trim().max(300),
  interests: z.string().trim().max(300),
});
export type Cv = z.infer<typeof cvSchema>;
export type CvExperience = Cv["experiences"][number];
export type CvEducation = Cv["education"][number];

/** Ce qui part vers l'IA : jamais le nom ni les coordonnées, l'objet strict refuse tout champ en plus. */
export const cvWriteInputSchema = z
  .strictObject({
    jobTitle: cvSchema.shape.jobTitle.min(2),
    summary: cvSchema.shape.summary,
    experiences: cvSchema.shape.experiences,
    education: cvSchema.shape.education,
    skills: cvSchema.shape.skills,
    languages: cvSchema.shape.languages,
    jobOffer: z.string().trim().max(4000),
  })
  .refine(
    (d) => Boolean(d.summary || d.skills || d.experiences.some((e) => e.role || e.details) || d.education.some((e) => e.degree)),
    "Il manque des informations sur le parcours.",
  );
export type CvWriteInput = z.infer<typeof cvWriteInputSchema>;

export const cvDraftSchema = z.object({
  summary: z.string().trim().min(20).max(1500),
  experiences: z.array(z.object({ id: z.string(), bullets: z.array(z.string().trim().min(1).max(400)).max(6) })),
  skills: z.array(z.string().trim().min(1).max(80)).max(16),
});
export type CvDraft = z.infer<typeof cvDraftSchema>;

export const emptyExperience = (): CvExperience => ({ id: crypto.randomUUID(), role: "", company: "", start: "", end: "", details: "" });
export const emptyEducation = (): CvEducation => ({ id: crypto.randomUUID(), degree: "", school: "", year: "" });
export const emptyCv = (): Cv => ({
  template: "moderne", fullName: "", email: "", phone: "", city: "", link: "", jobTitle: "", summary: "",
  experiences: [], education: [], skills: "", languages: "", interests: "",
});

export const toWriteInput = (cv: Cv, jobOffer: string): CvWriteInput => ({
  jobTitle: cv.jobTitle, summary: cv.summary, experiences: cv.experiences, education: cv.education,
  skills: cv.skills, languages: cv.languages, jobOffer,
});

/** Garde les éléments entiers qui tiennent dans la limite du champ : un texte trop long rendrait le brouillon illisible au rechargement. */
const fit = (items: string[], separator: string, max: number) => {
  let out = "";
  for (const item of items) {
    const next = out ? out + separator + item : item;
    if (next.length > max) break;
    out = next;
  }
  return out;
};

/** L'IA ne touche qu'aux textes : postes, employeurs, dates, diplômes et coordonnées restent ceux de la personne. */
export const applyDraft = (cv: Cv, draft: CvDraft): Cv => ({
  ...cv,
  summary: draft.summary,
  skills: draft.skills.length > 0 ? fit(draft.skills, ", ", 800) : cv.skills,
  experiences: cv.experiences.map((e) => {
    const bullets = draft.experiences.find((d) => d.id === e.id)?.bullets ?? [];
    return bullets.length > 0 ? { ...e, details: fit(bullets, "\n", 1500) } : e;
  }),
});

export const toLines = (text: string) =>
  text.split("\n").map((l) => l.replace(/^\s*[-•*]\s*/, "").trim()).filter(Boolean);
export const toItems = (text: string) => text.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
export const period = (e: { start: string; end: string }) => [e.start, e.end].map((s) => s.trim()).filter(Boolean).join(" – ");
export const contactLine = (cv: Cv) => [cv.email, cv.phone, cv.city, cv.link].map((s) => s.trim()).filter(Boolean);

export interface CvEntry { title: string; place: string; date: string; lines: string[] }
export type CvSection =
  | { title: string; kind: "text"; text: string }
  | { title: string; kind: "entries"; entries: CvEntry[] };

/** Contenu commun à l'aperçu et au PDF : les deux ne peuvent pas diverger. */
export function cvSections(cv: Cv): CvSection[] {
  const experiences = cv.experiences
    .filter((e) => e.role || e.company || e.details)
    .map((e) => ({ title: e.role || e.company, place: e.role ? e.company : "", date: period(e), lines: toLines(e.details) }));
  const education = cv.education
    .filter((e) => e.degree || e.school)
    .map((e) => ({ title: e.degree || e.school, place: e.degree ? e.school : "", date: e.year, lines: [] }));
  const list = (title: string, text: string): CvSection[] =>
    toItems(text).length > 0 ? [{ title, kind: "text", text: toItems(text).join(" · ") }] : [];
  return [
    ...(cv.summary.trim() ? [{ title: "Profil", kind: "text" as const, text: cv.summary.trim() }] : []),
    ...(experiences.length > 0 ? [{ title: "Expérience professionnelle", kind: "entries" as const, entries: experiences }] : []),
    ...(education.length > 0 ? [{ title: "Formation", kind: "entries" as const, entries: education }] : []),
    ...list("Compétences", cv.skills),
    ...list("Langues", cv.languages),
    ...list("Centres d’intérêt", cv.interests),
  ];
}
