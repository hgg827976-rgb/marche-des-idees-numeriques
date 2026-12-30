CREATE TABLE public.cv_generations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','completed','failed','released')),
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
COMMENT ON TABLE public.cv_generations IS 'Compteur du générateur de CV. Le contenu des CV n''est jamais enregistré ici.';
COMMENT ON COLUMN public.cv_generations.status IS 'released = la passerelle IA a refusé avant exécution : non décompté.';
CREATE INDEX cv_generations_user_created_idx ON public.cv_generations (user_id, created_at DESC);
CREATE INDEX cv_generations_created_idx ON public.cv_generations (created_at DESC);

REVOKE ALL ON public.cv_generations FROM anon, authenticated;
GRANT SELECT ON public.cv_generations TO authenticated;
GRANT ALL ON public.cv_generations TO service_role;
ALTER TABLE public.cv_generations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "cv compteur lisible par admin" ON public.cv_generations FOR SELECT TO authenticated
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

INSERT INTO public.platform_settings (key, value, is_public) VALUES ('cv_ai_monthly_limit', '30', false)
ON CONFLICT (key) DO NOTHING;

CREATE FUNCTION public.cv_ai_quota(_user_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH lim AS (
    SELECT coalesce((SELECT CASE WHEN value ~ '^\d{1,6}$' THEN value::int ELSE 0 END
                     FROM public.platform_settings WHERE key = 'cv_ai_monthly_limit'), 0) AS monthly
  )
  SELECT jsonb_build_object(
    'user_left', greatest(0, 3 - (SELECT count(*) FROM public.cv_generations
       WHERE user_id = _user_id AND status <> 'released' AND created_at > now() - interval '24 hours')),
    'site_left', greatest(0, (SELECT monthly FROM lim) - (SELECT count(*) FROM public.cv_generations
       WHERE status <> 'released'
         AND created_at >= date_trunc('month', now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels'))
  );
$$;

CREATE FUNCTION public.claim_cv_generation(_user_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_quota jsonb; v_id uuid;
BEGIN
  -- Un seul décompte à la fois : deux demandes simultanées ne peuvent pas dépasser une limite.
  PERFORM pg_advisory_xact_lock(hashtext('cv_generations'));
  IF EXISTS (SELECT 1 FROM public.cv_generations WHERE user_id = _user_id AND status = 'running'
             AND created_at > now() - interval '3 minutes') THEN
    RAISE EXCEPTION 'Une rédaction est déjà en cours pour votre compte. Patientez un instant.' USING ERRCODE = 'P0001';
  END IF;
  v_quota := public.cv_ai_quota(_user_id);
  IF (v_quota->>'user_left')::int <= 0 THEN
    RAISE EXCEPTION 'Vous avez utilisé vos 3 rédactions gratuites des dernières 24 heures. Revenez demain ; votre CV reste modifiable et téléchargeable.' USING ERRCODE = 'P0001';
  END IF;
  IF (v_quota->>'site_left')::int <= 0 THEN
    RAISE EXCEPTION 'La rédaction par IA est complète pour ce mois-ci. Vous pouvez toujours remplir et télécharger votre CV gratuitement.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.cv_generations (user_id) VALUES (_user_id) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION public.cv_ai_quota(uuid), public.claim_cv_generation(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cv_ai_quota(uuid), public.claim_cv_generation(uuid) TO service_role;