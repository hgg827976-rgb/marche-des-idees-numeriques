ALTER TABLE public.ai_generations ADD COLUMN IF NOT EXISTS input jsonb;
UPDATE public.ai_generations SET status = 'error', error_message = 'Génération interrompue avant la fin.', completed_at = now() WHERE status = 'running';
CREATE UNIQUE INDEX IF NOT EXISTS ai_generations_one_running_idx ON public.ai_generations (status) WHERE status = 'running';