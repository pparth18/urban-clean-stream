DROP POLICY IF EXISTS "Crew members readable by authenticated" ON public.crew_members;
DROP POLICY IF EXISTS "Admins manage crew members" ON public.crew_members;

CREATE POLICY "Crew members readable by owner or admin"
  ON public.crew_members
  FOR SELECT
  TO authenticated
  USING (
    user_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::app_role))
  );

CREATE POLICY "Admins insert crew members"
  ON public.crew_members
  FOR INSERT
  TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::app_role)));

CREATE POLICY "Admins update crew members"
  ON public.crew_members
  FOR UPDATE
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::app_role)));

CREATE POLICY "Admins delete crew members"
  ON public.crew_members
  FOR DELETE
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::app_role)));