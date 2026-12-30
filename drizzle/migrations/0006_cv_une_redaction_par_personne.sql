CREATE OR REPLACE FUNCTION public.cv_ai_quota(_user_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH lim AS (
    SELECT coalesce((SELECT CASE WHEN value ~ '^\d{1,6}$' THEN value::int ELSE 0 END
                     FROM public.platform_settings WHERE key = 'cv_ai_monthly_limit'), 0) AS monthly
  )
  SELECT jsonb_build_object(
    'user_left', CASE WHEN EXISTS (SELECT 1 FROM public.cv_generations
       WHERE user_id = _user_id AND status = 'completed') THEN 0 ELSE 1 END,
    'site_left', greatest(0, (SELECT monthly FROM lim) - (SELECT count(*) FROM public.cv_generations
       WHERE status <> 'released'
         AND created_at >= date_trunc('month', now() AT TIME ZONE 'Europe/Brussels') AT TIME ZONE 'Europe/Brussels'))
  );
$$;

CREATE OR REPLACE FUNCTION public.claim_cv_generation(_user_id uuid)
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
    RAISE EXCEPTION 'Vous avez déjà utilisé votre rédaction gratuite. Votre CV reste modifiable et téléchargeable.' USING ERRCODE = 'P0001';
  END IF;
  -- Un échec ne fait pas perdre la rédaction gratuite, mais les essais ratés consomment des crédits : ils sont bornés.
  IF (SELECT count(*) FROM public.cv_generations WHERE user_id = _user_id AND status IN ('failed','running')
      AND created_at > now() - interval '24 hours') >= 3 THEN
    RAISE EXCEPTION 'Plusieurs essais n''ont pas abouti. Réessayez demain : votre rédaction gratuite est conservée.' USING ERRCODE = 'P0001';
  END IF;
  IF (v_quota->>'site_left')::int <= 0 THEN
    RAISE EXCEPTION 'La rédaction par IA est complète pour ce mois-ci. Vous pouvez toujours remplir et télécharger votre CV gratuitement.' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.cv_generations (user_id) VALUES (_user_id) RETURNING id INTO v_id;
  RETURN v_id;
END $$;