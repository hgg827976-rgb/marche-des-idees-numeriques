import { supabase } from "@/integrations/supabase/client";
import type { Json, Tables } from "@/integrations/supabase/types";
import { isInternalPath, parseFaqJson, parseLinksJson } from "./ai-studio.types";
import { type ArticleDraft, type ArticleNotes, EMPTY_NOTES, notesSchema, parseFacts, parseSources, parseTimeline } from "./articles";
import { slugify, UserError } from "./format";

export function toDraft(g: Tables<"guides">, notes: ArticleNotes = EMPTY_NOTES): ArticleDraft {
  return {
    id: g.id, section: g.section === "actualite" ? "actualite" : "guide", topicId: g.topic_id, workflowStatus: g.workflow_status, title: g.title, slug: g.slug, excerpt: g.excerpt, body: g.body, authorName: g.author_name,
    sources: parseSources(g.sources), keyFacts: parseFacts(g.key_facts), timeline: parseTimeline(g.timeline), faq: parseFaqJson(g.faq), internalLinks: parseLinksJson(g.internal_links),
    primaryKeyword: g.primary_keyword, secondaryKeywords: g.secondary_keywords, metaTitle: g.meta_title, metaDescription: g.meta_description, noindex: g.noindex,
    coverPath: g.cover_path, coverImageUrl: g.cover_image_url, coverImageAlt: g.cover_image_alt, coverCaption: g.cover_caption, coverCredit: g.cover_credit, coverLicense: g.cover_license, coverSourceUrl: g.cover_source_url,
    isPublished: g.is_published, publishedAt: g.published_at, contentUpdatedAt: g.content_updated_at, aiGenerated: g.ai_generated, aiModel: g.ai_model, notes,
  };
}

export async function loadArticle(id: string): Promise<ArticleDraft | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [g, n] = await Promise.all([supabase.from("guides").select("*").eq("id", id).maybeSingle(), supabase.from("article_notes").select("notes").eq("guide_id", id).maybeSingle()]);
  if (g.error) throw g.error;
  if (n.error) throw n.error;
  return g.data ? toDraft(g.data, n.data ? notesSchema.parse(n.data.notes) : EMPTY_NOTES) : null;
}

const json = (v: unknown) => v as NonNullable<Json>;
/** Enregistre l'article ; la publication reste refusée par la base s'il manque un élément obligatoire. */
export async function saveArticle(d: ArticleDraft, isNew: boolean, status: string): Promise<ArticleDraft> {
  const id = d.id ?? crypto.randomUUID();
  if (d.title.trim().length < 3) throw new UserError("Donnez un titre à l’article.");
  if (!d.body.trim()) throw new UserError("Le texte de l’article est vide.");
  const publish = status === "published";
  const row = {
    section: d.section, topic_id: d.section === "actualite" ? d.topicId : null, workflow_status: status, is_published: publish,
    title: d.title.trim(), slug: slugify(d.slug || d.title), excerpt: d.excerpt.trim(), body: d.body.trim(), author_name: d.authorName.trim(),
    sources: json(d.sources), key_facts: json(d.keyFacts.filter((f) => f.text.trim())), timeline: json(d.timeline.filter((t) => t.date.trim() && t.text.trim())), faq: json(d.faq.filter((f) => f.question.trim() && f.answer.trim())),
    internal_links: json(d.internalLinks.filter((l) => isInternalPath(l.path))), primary_keyword: d.primaryKeyword.trim(), secondary_keywords: d.secondaryKeywords.slice(0, 5), meta_title: d.metaTitle.trim(), meta_description: d.metaDescription.trim(), noindex: d.noindex,
    cover_path: d.coverPath, cover_image_url: d.coverImageUrl, cover_image_alt: d.coverImageAlt.trim(), cover_caption: d.coverCaption.trim(), cover_credit: d.coverCredit.trim(), cover_license: d.coverLicense, cover_source_url: d.coverSourceUrl.trim(),
    published_at: publish ? (d.publishedAt ?? new Date().toISOString()) : d.publishedAt, ai_generated: d.aiGenerated, ai_model: d.aiModel, ai_provider: d.aiGenerated ? "gemini" : null,
  };
  const res = isNew ? await supabase.from("guides").insert({ id, ...row }).select("*").single() : await supabase.from("guides").update(row).eq("id", id).select("*").single();
  if (res.error?.code === "23505") throw new UserError("Cette adresse est déjà utilisée par un autre article : modifiez-la.");
  if (res.error) throw res.error;
  const n = await supabase.from("article_notes").upsert({ guide_id: id, notes: json(d.notes) });
  if (n.error) throw n.error;
  return toDraft(res.data, d.notes);
}
