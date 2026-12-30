ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'editor';

CREATE FUNCTION public.can_edit_content(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text IN ('admin','editor'))
$$;
REVOKE ALL ON FUNCTION public.can_edit_content(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_edit_content(uuid) TO authenticated, service_role;

CREATE FUNCTION public.set_editor_role(_user_id uuid, _grant boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Accès réservé aux administrateurs.'; END IF;
  IF _grant THEN INSERT INTO public.user_roles(user_id, role) VALUES (_user_id, 'editor') ON CONFLICT DO NOTHING;
  ELSE DELETE FROM public.user_roles WHERE user_id = _user_id AND role::text = 'editor'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.set_editor_role(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_editor_role(uuid, boolean) TO authenticated;

-- Thèmes d'actualité
CREATE TABLE public.news_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 300),
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.news_topics TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.news_topics TO authenticated;
GRANT ALL ON public.news_topics TO service_role;
ALTER TABLE public.news_topics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "themes publics" ON public.news_topics FOR SELECT TO anon USING (is_active);
CREATE POLICY "themes lisibles" ON public.news_topics FOR SELECT TO authenticated USING (is_active OR (SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "themes ajout admin" ON public.news_topics FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "themes modif admin" ON public.news_topics FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "themes suppr admin" ON public.news_topics FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));
INSERT INTO public.news_topics (slug, name, description, sort_order) VALUES
 ('intelligence-artificielle','Intelligence artificielle','Annonces, recherches et usages de l’intelligence artificielle.',1),
 ('chatgpt-assistants-ia','ChatGPT et assistants IA','Nouveautés de ChatGPT, Gemini, Claude et des autres assistants.',2),
 ('modeles-ia','Modèles IA','Sorties et évolutions des grands modèles d’intelligence artificielle.',3),
 ('outils-applications','Outils et applications','Logiciels et applications utiles, et ce qui change dans leurs versions.',4),
 ('cybersecurite','Cybersécurité','Failles, arnaques et bonnes pratiques pour protéger ses comptes et ses données.',5),
 ('reseaux-sociaux-plateformes','Réseaux sociaux et plateformes','Changements sur les réseaux sociaux et les grandes plateformes.',6),
 ('smartphones-high-tech','Smartphones et high-tech','Téléphones, ordinateurs et objets connectés.',7),
 ('startups-entreprises-tech','Startups et entreprises tech','Vie des entreprises technologiques, lancements et rachats.',8),
 ('innovations-reglementation','Innovations et réglementation','Innovations et règles qui encadrent le numérique, en Europe et ailleurs.',9);
CREATE TRIGGER a_news_topics AFTER INSERT OR UPDATE OR DELETE ON public.news_topics FOR EACH ROW EXECUTE FUNCTION public.audit_change();

-- Articles : extension de la table existante
ALTER TABLE public.guides
  ADD COLUMN section text NOT NULL DEFAULT 'guide' CHECK (section IN ('guide','actualite')),
  ADD COLUMN topic_id uuid REFERENCES public.news_topics(id) ON DELETE RESTRICT,
  ADD COLUMN workflow_status text NOT NULL DEFAULT 'draft' CHECK (workflow_status IN ('draft','review','validated','published','archived')),
  ADD COLUMN author_name text NOT NULL DEFAULT '' CHECK (char_length(author_name) <= 120),
  ADD COLUMN sources jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(sources) = 'array' AND octet_length(sources::text) <= 40000),
  ADD COLUMN key_facts jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(key_facts) = 'array' AND octet_length(key_facts::text) <= 40000),
  ADD COLUMN timeline jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(timeline) = 'array' AND octet_length(timeline::text) <= 40000),
  ADD COLUMN cover_path text,
  ADD COLUMN cover_caption text NOT NULL DEFAULT '',
  ADD COLUMN cover_credit text NOT NULL DEFAULT '',
  ADD COLUMN cover_license text NOT NULL DEFAULT '',
  ADD COLUMN cover_source_url text NOT NULL DEFAULT '',
  ADD COLUMN noindex boolean NOT NULL DEFAULT false,
  ADD COLUMN content_updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN reviewed_at timestamptz,
  ADD CONSTRAINT guides_cover_scoped CHECK (cover_path LIKE id::text || '/%');
ALTER TABLE public.guides DISABLE TRIGGER t_guides;
UPDATE public.guides SET content_updated_at = updated_at, workflow_status = CASE WHEN is_published THEN 'published' ELSE 'draft' END WHERE id IS NOT NULL;
ALTER TABLE public.guides ENABLE TRIGGER t_guides;
CREATE INDEX guides_section_pub_idx ON public.guides (section, is_published, published_at DESC);
CREATE INDEX guides_topic_idx ON public.guides (topic_id, published_at DESC);
CREATE INDEX guides_reviewed_by_idx ON public.guides (reviewed_by);

DROP POLICY "guides lisibles" ON public.guides;
DROP POLICY "guides ajout admin" ON public.guides;
DROP POLICY "guides modif admin" ON public.guides;
CREATE POLICY "guides lisibles" ON public.guides FOR SELECT TO authenticated USING (is_published OR (SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "guides ajout equipe" ON public.guides FOR INSERT TO authenticated WITH CHECK ((SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "guides modif equipe" ON public.guides FOR UPDATE TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid())))) WITH CHECK ((SELECT public.can_edit_content((SELECT auth.uid()))));

DROP POLICY "Admins can select ai_generations" ON public.ai_generations;
DROP POLICY "Admins can insert ai_generations" ON public.ai_generations;
DROP POLICY "Admins can update ai_generations" ON public.ai_generations;
CREATE POLICY "generations lecture equipe" ON public.ai_generations FOR SELECT TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "generations ajout equipe" ON public.ai_generations FOR INSERT TO authenticated WITH CHECK ((SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "generations modif equipe" ON public.ai_generations FOR UPDATE TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid())))) WITH CHECK ((SELECT public.can_edit_content((SELECT auth.uid()))));

CREATE TABLE public.article_notes (
  guide_id uuid PRIMARY KEY REFERENCES public.guides(id) ON DELETE CASCADE,
  notes jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(notes) = 'object' AND octet_length(notes::text) <= 40000),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.article_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guide_id uuid NOT NULL REFERENCES public.guides(id) ON DELETE CASCADE,
  actor_id uuid,
  action text NOT NULL,
  fields text[] NOT NULL DEFAULT '{}',
  previous jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX article_revisions_guide_idx ON public.article_revisions (guide_id, created_at DESC);

-- Socle SEO
CREATE TABLE public.seo_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_type text NOT NULL CHECK (page_type IN ('page','category','product','topic')),
  page_id text NOT NULL CHECK (char_length(page_id) BETWEEN 1 AND 200),
  title text NOT NULL DEFAULT '' CHECK (char_length(title) <= 75),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 170),
  image_url text NOT NULL DEFAULT '' CHECK (image_url = '' OR image_url ~ '^https://[^\s]+$'),
  noindex boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (page_type, page_id)
);
CREATE TABLE public.seo_keywords (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expression text NOT NULL CHECK (char_length(btrim(expression)) BETWEEN 2 AND 120),
  norm text GENERATED ALWAYS AS (lower(btrim(expression))) STORED UNIQUE,
  category text NOT NULL DEFAULT '' CHECK (char_length(category) <= 120),
  intent text NOT NULL DEFAULT 'informationnelle' CHECK (intent IN ('informationnelle','commerciale','transactionnelle','navigationnelle')),
  status text NOT NULL DEFAULT 'actif' CHECK (status IN ('actif','a_etudier','abandonne')),
  source text NOT NULL DEFAULT 'manuel' CHECK (source IN ('manuel','ia','import')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.seo_keyword_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  keyword_id uuid NOT NULL REFERENCES public.seo_keywords(id) ON DELETE CASCADE,
  page_type text NOT NULL CHECK (page_type IN ('page','category','product','topic','guide','actualite')),
  page_id text NOT NULL,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (keyword_id, page_type, page_id)
);
CREATE UNIQUE INDEX seo_assign_one_primary_idx ON public.seo_keyword_assignments (page_type, page_id) WHERE is_primary;
CREATE TABLE public.seo_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  page_type text NOT NULL,
  page_id text NOT NULL,
  page_path text NOT NULL DEFAULT '',
  page_label text NOT NULL DEFAULT '',
  content_hash text NOT NULL DEFAULT '',
  payload jsonb NOT NULL CHECK (octet_length(payload::text) <= 40000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected')),
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seo_suggestions_page_idx ON public.seo_suggestions (page_type, page_id, created_at DESC);
CREATE INDEX seo_suggestions_status_idx ON public.seo_suggestions (status, created_at DESC);
CREATE TABLE public.seo_redirects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_path text NOT NULL UNIQUE CHECK (from_path ~ '^/[^/\\?#\s][^?#\s]*$'),
  to_path text CHECK (to_path IS NULL OR to_path ~ '^/([^/\\\s][^\s]*)?$'),
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (to_path IS DISTINCT FROM from_path)
);
COMMENT ON COLUMN public.seo_redirects.to_path IS 'NULL : contenu retiré définitivement (410).';
CREATE TABLE public.seo_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  origin text NOT NULL DEFAULT 'manuel' CHECK (origin IN ('manuel','automatique')),
  pages integer NOT NULL,
  issues integer NOT NULL,
  score integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seo_audits_created_idx ON public.seo_audits (created_at DESC);
CREATE TABLE public.seo_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 140),
  section text NOT NULL DEFAULT 'guide' CHECK (section IN ('guide','actualite')),
  primary_keyword text NOT NULL DEFAULT '',
  secondary_keywords text[] NOT NULL DEFAULT '{}' CHECK (cardinality(secondary_keywords) <= 5),
  intent text NOT NULL DEFAULT 'informationnelle',
  audience text NOT NULL DEFAULT '',
  objective text NOT NULL DEFAULT '',
  outline text NOT NULL DEFAULT '' CHECK (char_length(outline) <= 6000),
  priority text NOT NULL DEFAULT 'moyenne' CHECK (priority IN ('haute','moyenne','basse')),
  planned_on date,
  status text NOT NULL DEFAULT 'idee' CHECK (status IN ('idee','brouillon','ecartee')),
  guide_id uuid REFERENCES public.guides(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX seo_calendar_guide_idx ON public.seo_calendar (guide_id);
CREATE TABLE public.seo_search_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dimension text NOT NULL CHECK (dimension IN ('page','query','date')),
  label text NOT NULL,
  clicks integer NOT NULL,
  impressions integer NOT NULL,
  ctr double precision NOT NULL,
  position double precision NOT NULL,
  synced_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dimension, label)
);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['article_notes','seo_metadata','seo_keywords','seo_keyword_assignments','seo_suggestions','seo_calendar'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "equipe editoriale ajout" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.can_edit_content((SELECT auth.uid()))))', t);
    EXECUTE format('CREATE POLICY "equipe editoriale modif" ON public.%I FOR UPDATE TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid())))) WITH CHECK ((SELECT public.can_edit_content((SELECT auth.uid()))))', t);
    EXECUTE format('CREATE POLICY "equipe editoriale suppr" ON public.%I FOR DELETE TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid()))))', t);
    IF t <> 'seo_metadata' THEN EXECUTE format('CREATE POLICY "equipe editoriale lecture" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid()))))', t); END IF;
  END LOOP;
END $$;
GRANT SELECT ON public.seo_metadata TO anon;
CREATE POLICY "seo pages publiques" ON public.seo_metadata FOR SELECT TO anon USING (page_type <> 'product' OR EXISTS (SELECT 1 FROM public.products p WHERE p.id::text = page_id AND p.status = 'approved'));
CREATE POLICY "seo lisible" ON public.seo_metadata FOR SELECT TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid()))) OR page_type <> 'product' OR EXISTS (SELECT 1 FROM public.products p WHERE p.id::text = page_id AND p.status = 'approved'));

GRANT SELECT ON public.article_revisions TO authenticated;
GRANT ALL ON public.article_revisions, public.seo_redirects, public.seo_audits, public.seo_search_metrics TO service_role;
ALTER TABLE public.article_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "journal lecture equipe" ON public.article_revisions FOR SELECT TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid()))));

GRANT SELECT ON public.seo_redirects TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_redirects TO authenticated;
ALTER TABLE public.seo_redirects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "redirections publiques" ON public.seo_redirects FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "redirections ajout admin" ON public.seo_redirects FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "redirections modif admin" ON public.seo_redirects FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "redirections suppr admin" ON public.seo_redirects FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE TRIGGER a_seo_redirects AFTER INSERT OR UPDATE OR DELETE ON public.seo_redirects FOR EACH ROW EXECUTE FUNCTION public.audit_change();
CREATE TRIGGER a_seo_metadata AFTER INSERT OR UPDATE OR DELETE ON public.seo_metadata FOR EACH ROW EXECUTE FUNCTION public.audit_change();
CREATE TRIGGER t_seo_metadata BEFORE UPDATE ON public.seo_metadata FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER t_seo_keywords BEFORE UPDATE ON public.seo_keywords FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER t_article_notes BEFORE UPDATE ON public.article_notes FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

GRANT SELECT, INSERT ON public.seo_audits TO authenticated;
ALTER TABLE public.seo_audits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audits lecture equipe" ON public.seo_audits FOR SELECT TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "audits ajout equipe" ON public.seo_audits FOR INSERT TO authenticated WITH CHECK ((SELECT public.can_edit_content((SELECT auth.uid()))));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.seo_search_metrics TO authenticated;
ALTER TABLE public.seo_search_metrics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "statistiques lecture equipe" ON public.seo_search_metrics FOR SELECT TO authenticated USING ((SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "statistiques ajout admin" ON public.seo_search_metrics FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "statistiques modif admin" ON public.seo_search_metrics FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "statistiques suppr admin" ON public.seo_search_metrics FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));

-- Règles de publication
CREATE FUNCTION public.guide_rules() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  uid uuid := auth.uid();
  is_admin boolean := uid IS NOT NULL AND public.has_role(uid, 'admin');
  was boolean := false;
  missing text[] := '{}';
BEGIN
  IF tg_op = 'UPDATE' THEN was := old.is_published; END IF;
  IF uid IS NOT NULL AND NOT is_admin AND (new.is_published OR was) THEN
    RAISE EXCEPTION 'Seul un administrateur peut publier, modifier ou retirer un article en ligne.';
  END IF;
  IF was AND new.section <> old.section THEN RAISE EXCEPTION 'Dépubliez l’article avant de le changer de rubrique.'; END IF;
  IF new.is_published THEN new.workflow_status := 'published';
  ELSIF new.workflow_status = 'published' THEN new.workflow_status := 'draft'; END IF;
  IF new.section = 'actualite' THEN
    -- La date d'une actualité est celle de sa première mise en ligne : elle ne se choisit pas et ne se rajeunit pas.
    new.published_at := CASE WHEN tg_op = 'UPDATE' THEN old.published_at END;
    IF new.is_published THEN
      new.published_at := coalesce(new.published_at, now());
      IF NOT is_admin THEN RAISE EXCEPTION 'Une actualité doit être relue et publiée par un administrateur connecté.'; END IF;
      IF new.topic_id IS NULL THEN missing := missing || 'thème'::text; END IF;
      IF btrim(new.author_name) = '' THEN missing := missing || 'auteur réel'::text; END IF;
      IF btrim(new.excerpt) = '' THEN missing := missing || 'chapô'::text; END IF;
      IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(new.sources) s WHERE s->>'url' ~ '^https?://[^\s]+$') THEN missing := missing || 'source avec lien'::text; END IF;
    END IF;
  END IF;
  IF new.is_published AND new.cover_path IS NOT NULL THEN
    IF btrim(new.cover_image_alt) = '' THEN missing := missing || 'description de l’image'::text; END IF;
    IF btrim(new.cover_license) = '' THEN missing := missing || 'licence de l’image'::text; END IF;
    IF btrim(new.cover_credit) = '' THEN missing := missing || 'crédit de l’image'::text; END IF;
  END IF;
  IF cardinality(missing) > 0 THEN RAISE EXCEPTION 'Publication impossible, il manque : %.', array_to_string(missing, ', '); END IF;
  IF new.is_published AND NOT was THEN new.reviewed_by := uid; new.reviewed_at := now(); END IF;
  IF tg_op = 'UPDATE' THEN
    new.content_updated_at := CASE WHEN (new.title, new.excerpt, new.body, new.sources, new.key_facts, new.timeline, new.faq) IS DISTINCT FROM (old.title, old.excerpt, old.body, old.sources, old.key_facts, old.timeline, old.faq) THEN now() ELSE old.content_updated_at END;
  END IF;
  RETURN new;
END $$;
CREATE TRIGGER a_guide_rules BEFORE INSERT OR UPDATE ON public.guides FOR EACH ROW EXECUTE FUNCTION public.guide_rules();

CREATE FUNCTION public.guide_journal() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE o jsonb; n jsonb := to_jsonb(new); changed text[]; act text := 'creation'; prefix text;
BEGIN
  IF tg_op = 'UPDATE' THEN
    o := to_jsonb(old);
    SELECT coalesce(array_agg(k ORDER BY k), '{}') INTO changed FROM jsonb_object_keys(n) k
      WHERE n->k IS DISTINCT FROM o->k AND k NOT IN ('updated_at','content_updated_at','reviewed_at','reviewed_by','published_at');
    IF cardinality(changed) = 0 THEN RETURN null; END IF;
    act := CASE WHEN new.is_published AND NOT old.is_published THEN 'publication'
                WHEN old.is_published AND NOT new.is_published THEN 'depublication'
                WHEN new.workflow_status <> old.workflow_status THEN 'statut:' || new.workflow_status
                ELSE 'modification' END;
    IF old.is_published AND new.is_published AND old.slug <> new.slug THEN
      prefix := CASE WHEN new.section = 'actualite' THEN '/actualite-ia-tech/' ELSE '/guides/' END;
      DELETE FROM public.seo_redirects WHERE from_path = prefix || new.slug;
      INSERT INTO public.seo_redirects(from_path, to_path, note) VALUES (prefix || old.slug, prefix || new.slug, 'Adresse d’article modifiée')
        ON CONFLICT (from_path) DO UPDATE SET to_path = excluded.to_path;
    END IF;
  END IF;
  INSERT INTO public.article_revisions(guide_id, actor_id, action, fields, previous)
  VALUES (new.id, auth.uid(), act, coalesce(changed, '{}'),
    CASE WHEN changed && ARRAY['title','excerpt','body'] THEN jsonb_build_object('title', old.title, 'excerpt', old.excerpt, 'body', old.body) END);
  RETURN null;
END $$;
CREATE TRIGGER b_guide_journal AFTER INSERT OR UPDATE ON public.guides FOR EACH ROW EXECUTE FUNCTION public.guide_journal();
REVOKE ALL ON FUNCTION public.guide_rules(), public.guide_journal() FROM PUBLIC, anon, authenticated;

INSERT INTO public.platform_settings (key, value, is_public) VALUES
 ('seo_property','',false), ('seo_automation','manuel',false), ('seo_daily_audit','off',false)
ON CONFLICT (key) DO NOTHING;

CREATE POLICY "images articles: depot" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'article-media' AND (SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "images articles: lecture" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'article-media' AND (SELECT public.can_edit_content((SELECT auth.uid()))));
CREATE POLICY "images articles: suppression" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'article-media' AND (SELECT public.can_edit_content((SELECT auth.uid()))));