-- Separate CHUGC queue: do not alter, drain, copy or grant access to Temp's queue.
CREATE TABLE public.study_feedback_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  issue_number integer CHECK (issue_number IS NULL OR issue_number > 0)
);
CREATE INDEX study_feedback_queue_pending_idx ON public.study_feedback_queue (created_at, id) WHERE issue_number IS NULL;
ALTER TABLE public.study_feedback_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.study_feedback_queue FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.study_feedback_queue TO service_role;

-- Five accepted CHUGC submissions/hour, serialized against concurrent requests.
-- The legacy queue keeps its own existing quota/lock/function unchanged.
CREATE FUNCTION public.enqueue_study_feedback(p_title text, p_body text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE new_id uuid;
BEGIN
  IF p_title IS NULL OR p_body IS NULL OR char_length(btrim(p_title)) NOT BETWEEN 1 AND 120
     OR char_length(btrim(p_body)) NOT BETWEEN 1 AND 500 THEN
    RAISE EXCEPTION 'invalid_feedback' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(1833307522);
  IF (SELECT count(*) FROM public.study_feedback_queue WHERE created_at > now() - interval '1 hour') >= 5 THEN
    RAISE EXCEPTION 'feedback_rate_limit' USING ERRCODE = 'P0001';
  END IF;
  INSERT INTO public.study_feedback_queue(title,body) VALUES (btrim(p_title),btrim(p_body)) RETURNING id INTO new_id;
  RETURN new_id;
END $$;
REVOKE ALL ON FUNCTION public.enqueue_study_feedback(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_study_feedback(text,text) TO service_role;
NOTIFY pgrst, 'reload schema';
