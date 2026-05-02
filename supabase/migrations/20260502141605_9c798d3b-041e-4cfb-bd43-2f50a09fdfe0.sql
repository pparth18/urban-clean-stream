-- Ensure realtime delivers full row data
ALTER TABLE public.waste_reports REPLICA IDENTITY FULL;

-- Add gallery columns for multiple before/after photos
ALTER TABLE public.waste_reports
  ADD COLUMN IF NOT EXISTS photos text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS resolution_photos text[] NOT NULL DEFAULT '{}';

-- Audit log table
CREATE TABLE IF NOT EXISTS public.report_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES public.waste_reports(id) ON DELETE CASCADE,
  actor_id uuid,
  actor_name text,
  actor_email text,
  field text NOT NULL,
  old_value text,
  new_value text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_audit_log_report ON public.report_audit_log(report_id, created_at DESC);

ALTER TABLE public.report_audit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view audit log"
  ON public.report_audit_log FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Reporters view their own audit"
  ON public.report_audit_log FOR SELECT
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.waste_reports r WHERE r.id = report_id AND r.user_id = auth.uid()));

-- Trigger function to record changes
CREATE OR REPLACE FUNCTION public.log_report_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  uname text;
  uemail text;
BEGIN
  IF uid IS NOT NULL THEN
    SELECT name, email INTO uname, uemail FROM public.profiles WHERE id = uid;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.report_audit_log(report_id, actor_id, actor_name, actor_email, field, old_value, new_value)
    VALUES (NEW.id, uid, uname, uemail, 'status', OLD.status::text, NEW.status::text);
  END IF;
  IF NEW.priority IS DISTINCT FROM OLD.priority THEN
    INSERT INTO public.report_audit_log(report_id, actor_id, actor_name, actor_email, field, old_value, new_value)
    VALUES (NEW.id, uid, uname, uemail, 'priority', OLD.priority::text, NEW.priority::text);
  END IF;
  IF NEW.assigned_crew IS DISTINCT FROM OLD.assigned_crew THEN
    INSERT INTO public.report_audit_log(report_id, actor_id, actor_name, actor_email, field, old_value, new_value)
    VALUES (NEW.id, uid, uname, uemail, 'assigned_crew',
      (SELECT name FROM public.crews WHERE id = OLD.assigned_crew),
      (SELECT name FROM public.crews WHERE id = NEW.assigned_crew));
  END IF;
  IF NEW.rating IS DISTINCT FROM OLD.rating THEN
    INSERT INTO public.report_audit_log(report_id, actor_id, actor_name, actor_email, field, old_value, new_value)
    VALUES (NEW.id, uid, uname, uemail, 'rating', OLD.rating::text, NEW.rating::text);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_report_changes ON public.waste_reports;
CREATE TRIGGER trg_log_report_changes
  AFTER UPDATE ON public.waste_reports
  FOR EACH ROW EXECUTE FUNCTION public.log_report_changes();

-- Add audit log to realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.report_audit_log;
ALTER TABLE public.report_audit_log REPLICA IDENTITY FULL;