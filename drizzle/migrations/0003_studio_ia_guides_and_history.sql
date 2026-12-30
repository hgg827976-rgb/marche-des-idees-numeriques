ALTER TABLE public.guides
  ADD COLUMN IF NOT EXISTS meta_title text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS meta_description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS primary_keyword text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS secondary_keywords text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS cover_image_url text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cover_image_alt text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS faq jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS internal_links jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS ai_generated boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_provider text,
  ADD COLUMN IF NOT EXISTS ai_model text,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS guides_ai_generated_updated_idx
  ON public.guides (ai_generated, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_generations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  guide_id uuid REFERENCES public.guides(id) ON DELETE SET NULL,
  provider text NOT NULL,
  model text NOT NULL,
  action text NOT NULL DEFAULT 'generate',
  topic text NOT NULL DEFAULT '',
  status text NOT NULL CHECK (status IN ('running', 'completed', 'error', 'quota_exceeded')),
  http_status integer,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

GRANT SELECT, INSERT, UPDATE ON public.ai_generations TO authenticated;
GRANT ALL ON public.ai_generations TO service_role;

ALTER TABLE public.ai_generations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can select ai_generations"
  ON public.ai_generations
  FOR SELECT
  TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Admins can insert ai_generations"
  ON public.ai_generations
  FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE POLICY "Admins can update ai_generations"
  ON public.ai_generations
  FOR UPDATE
  TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

CREATE INDEX IF NOT EXISTS ai_generations_actor_created_idx
  ON public.ai_generations (actor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS ai_generations_guide_id_idx
  ON public.ai_generations (guide_id);

CREATE INDEX IF NOT EXISTS ai_generations_created_at_idx
  ON public.ai_generations (created_at DESC);

CREATE INDEX IF NOT EXISTS ai_generations_status_created_idx
  ON public.ai_generations (status, created_at DESC);