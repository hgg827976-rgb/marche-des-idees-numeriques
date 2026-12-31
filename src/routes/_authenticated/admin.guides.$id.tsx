import { useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Confirm } from "@/components/site/confirm";
import { Toggle } from "@/components/site/product-editor";
import { Empty, Field, PageTitle, QueryView } from "@/components/site/ui";
import { useAction } from "@/hooks/use-data";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { slugify } from "@/lib/format";
import { Bold, Heading2, Heading3, Italic, Link as LinkIcon, List, Quote } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/guides/$id")({ component: Edit });
function Edit() {
  const { id } = Route.useParams();
  const query = useQuery({
    queryKey: ["admin", "guide", id],
    enabled: id !== "nouveau",
    queryFn: async () => {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { data, error } = await supabase.from("guides").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="max-w-2xl">
      <Link to="/admin/guides" className="text-sm font-medium text-primary hover:underline">
        Tous les guides
      </Link>
      <div className="mt-3">
        <PageTitle title={id === "nouveau" ? "Nouveau guide" : "Modifier le guide"} />
      </div>
      {id === "nouveau" ? (
        <GuideForm g={null} />
      ) : (
        <QueryView query={query}>
          {(g) => {
            const guide = g as Tables<"guides"> | null;
            return guide ? (
              <GuideForm key={guide.id} g={guide} />
            ) : (
              <Empty title="Guide introuvable" />
            );
          }}
        </QueryView>
      )}
    </div>
  );
}

function EditorTool({
  label,
  onClick,
  icon: Icon,
}: {
  label: string;
  onClick: () => void;
  icon: LucideIcon;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-9 place-items-center rounded-md hover:bg-secondary"
    >
      <Icon className="size-4" aria-hidden="true" />
    </button>
  );
}

function ArticlePreview({ body }: { body: string }) {
  const lines = body.split("\n");
  return (
    <article className="min-h-[28rem] p-5 sm:p-8">
      {lines.map((line, index) => {
        if (!line.trim()) return <div key={index} className="h-3" />;
        if (line.startsWith("## "))
          return (
            <h2 key={index} className="mt-5 text-2xl font-extrabold">
              {line.slice(3)}
            </h2>
          );
        if (line.startsWith("### "))
          return (
            <h3 key={index} className="mt-4 text-xl font-bold">
              {line.slice(4)}
            </h3>
          );
        if (line.startsWith("> "))
          return (
            <blockquote
              key={index}
              className="border-l-4 border-primary pl-4 italic text-muted-foreground"
            >
              {line.slice(2)}
            </blockquote>
          );
        if (line.startsWith("- "))
          return (
            <p key={index} className="ml-4 list-item">
              {line.slice(2)}
            </p>
          );
        const image = /^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/.exec(line);
        if (image)
          return (
            <img
              key={index}
              src={image[2]}
              alt={image[1]}
              className="my-6 max-h-[28rem] w-full rounded-xl object-cover"
            />
          );
        return (
          <p key={index} className="leading-7">
            {line}
          </p>
        );
      })}
    </article>
  );
}

function GuideForm({ g }: { g: Tables<"guides"> | null }) {
  const navigate = useNavigate();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const [pub, setPub] = useState(g?.is_published ?? false);
  const [preview, setPreview] = useState(false);
  const [body, setBody] = useState(g?.body ?? "");
  const coverMatch = g?.body.match(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\n*/);
  const [coverUrl, setCoverUrl] = useState(coverMatch?.[2] ?? "");
  const [coverAlt, setCoverAlt] = useState(coverMatch?.[1] ?? "");
  const back = () => void navigate({ to: "/admin/guides" });
  const save = useAction(
    (f: FormData) => {
      const get = (k: string) => String(f.get(k)).trim();
      const rawBody = get("body")
        .replace(/^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)\n*/, "")
        .trim();
      const cover = coverUrl.trim()
        ? `![${coverAlt.trim() || get("title")}](${coverUrl.trim()})\n\n`
        : "";
      const v = {
        title: get("title"),
        slug: slugify(get("slug") || get("title")),
        excerpt: get("excerpt"),
        body: `${cover}${rawBody}`,
        is_published: pub,
        published_at: pub
          ? (g?.published_at ?? new Date().toISOString())
          : (g?.published_at ?? null),
      };
      return g
        ? supabase.from("guides").update(v).eq("id", g.id)
        : supabase.from("guides").insert(v);
    },
    "Guide enregistré",
    back,
  );
  const del = useAction(
    (id: string) => supabase.from("guides").delete().eq("id", id),
    "Guide supprimé",
    back,
  );
  const wrap = (before: string, after = before, fallback = "") => {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = body.slice(start, end) || fallback;
    const next = `${body.slice(0, start)}${before}${selected}${after}${body.slice(end)}`;
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };
  const prefix = (value: string) => {
    const el = bodyRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const lineStart = body.lastIndexOf("\n", start - 1) + 1;
    setBody(`${body.slice(0, lineStart)}${value}${body.slice(lineStart)}`);
    requestAnimationFrame(() => el.focus());
  };
  return (
    <form
      className="mt-8 space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(new FormData(e.currentTarget));
      }}
    >
      <Field label="Titre">
        {(id) => (
          <Input
            id={id}
            name="title"
            required
            minLength={3}
            maxLength={140}
            defaultValue={g?.title}
          />
        )}
      </Field>
      <Field label="Adresse de la page" hint="Facultatif : créée à partir du titre.">
        {(id) => <Input id={id} name="slug" defaultValue={g?.slug} />}
      </Field>
      <Field label="Résumé" hint="Affiché dans les moteurs de recherche.">
        {(id) => (
          <Textarea id={id} name="excerpt" maxLength={300} rows={2} defaultValue={g?.excerpt} />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr]">
        <Field label="Image de couverture (URL)">
          {(id) => (
            <Input
              id={id}
              type="url"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="https://"
            />
          )}
        </Field>
        <Field label="Texte alternatif de la couverture">
          {(id) => (
            <Input
              id={id}
              value={coverAlt}
              onChange={(e) => setCoverAlt(e.target.value)}
              maxLength={200}
            />
          )}
        </Field>
      </div>
      <div className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center gap-1 border-b p-2">
          <EditorTool label="Titre H2" onClick={() => prefix("## ")} icon={Heading2} />
          <EditorTool label="Titre H3" onClick={() => prefix("### ")} icon={Heading3} />
          <EditorTool label="Gras" onClick={() => wrap("**", "**", "texte gras")} icon={Bold} />
          <EditorTool
            label="Italic"
            onClick={() => wrap("*", "*", "texte en italique")}
            icon={Italic}
          />
          <EditorTool label="Liste" onClick={() => prefix("- ")} icon={List} />
          <EditorTool label="Citation" onClick={() => prefix("> ")} icon={Quote} />
          <EditorTool
            label="Lien"
            onClick={() => wrap("[", "](https://)", "texte du lien")}
            icon={LinkIcon}
          />
          <button
            type="button"
            className="ml-auto rounded-md px-3 py-2 text-sm font-semibold hover:bg-secondary"
            onClick={() => setPreview((v) => !v)}
          >
            {preview ? "Écrire" : "Aperçu"}
          </button>
        </div>
        {preview ? (
          <ArticlePreview body={body} />
        ) : (
          <Textarea
            ref={bodyRef}
            name="body"
            required
            minLength={20}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={18}
            className="min-h-[28rem] resize-y rounded-none border-0 focus-visible:ring-0"
          />
        )}
      </div>
      <Toggle label="Publié" checked={pub} onChange={setPub} />
      <div className="flex gap-3">
        <Button type="submit" disabled={save.isPending}>
          Enregistrer
        </Button>
        {g && (
          <Confirm
            title="Supprimer ce guide ?"
            text="Cette action est définitive."
            action="Supprimer"
            onConfirm={() => del.mutate(g.id)}
            trigger={
              <Button type="button" variant="outline">
                Supprimer
              </Button>
            }
          />
        )}
      </div>
    </form>
  );
}
