
-- 1. PROFILES: restrict broad SELECT
DROP POLICY IF EXISTS "Profiles readable by authenticated" ON public.profiles;

CREATE POLICY "Users view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Admins view all profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Safe leaderboard view (owner-privileged, no sensitive columns)
CREATE OR REPLACE VIEW public.public_leaderboard
WITH (security_invoker = false) AS
  SELECT id, name, eco_points, reports_count, zone
  FROM public.profiles;

GRANT SELECT ON public.public_leaderboard TO authenticated;

-- 2. REPORT_AUDIT_LOG: admins only
DROP POLICY IF EXISTS "Reporters view their own audit" ON public.report_audit_log;

-- 3. CREWS: restrict SELECT
DROP POLICY IF EXISTS "Crews readable by authenticated" ON public.crews;

CREATE POLICY "Admins view crews"
  ON public.crews FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Members view their crew"
  ON public.crews FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.crew_members cm
    WHERE cm.crew_id = crews.id AND cm.user_id = auth.uid()
  ));

CREATE POLICY "Workers view crews of assigned reports"
  ON public.crews FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'worker'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.waste_reports r
      JOIN public.crew_members cm ON cm.crew_id = r.assigned_crew
      WHERE r.assigned_crew = crews.id AND cm.user_id = auth.uid()
    )
  );

-- 4. FLEET: restrict SELECT
DROP POLICY IF EXISTS "Fleet readable by authenticated" ON public.fleet;

CREATE POLICY "Admins view fleet"
  ON public.fleet FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Workers view fleet of their crew"
  ON public.fleet FOR SELECT TO authenticated
  USING (
    public.has_role(auth.uid(), 'worker'::app_role)
    AND fleet.crew_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.crew_members cm
      WHERE cm.crew_id = fleet.crew_id AND cm.user_id = auth.uid()
    )
  );

-- 5. STORAGE: waste-photos
DROP POLICY IF EXISTS "Authenticated can upload waste photos" ON storage.objects;
CREATE POLICY "Users upload own waste photos"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'waste-photos'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Drop broad public SELECT to prevent bucket listing.
-- Public bucket file URLs continue to work via direct path access.
DROP POLICY IF EXISTS "Waste photos publicly readable" ON storage.objects;

-- 6. FUNCTIONS: fix search_path on touch_updated_at
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$function$;

-- Revoke EXECUTE on trigger-only SECURITY DEFINER functions from clients.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_report() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.award_eco_points() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_report_changes() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.touch_updated_at() FROM PUBLIC, anon, authenticated;

-- has_role is used in RLS policies; revoke from anon only.
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
