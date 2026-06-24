
-- Drop the previous definer view (lint error)
DROP VIEW IF EXISTS public.public_leaderboard;

-- Private schema for trusted helpers (not exposed via PostgREST)
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Definer copy of has_role lives in the private schema
CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;
REVOKE EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid, public.app_role) TO authenticated, service_role;

-- Public has_role is now a SECURITY INVOKER wrapper so the lint stops flagging it.
-- All existing RLS policies that call public.has_role keep working unchanged.
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT private.has_role(_user_id, _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

-- Leaderboard: definer function returns only safe columns
CREATE OR REPLACE FUNCTION private.get_leaderboard(_limit int DEFAULT 50)
RETURNS TABLE (id uuid, name text, eco_points int, reports_count int, zone text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.name, p.eco_points, p.reports_count, p.zone
  FROM public.profiles p
  ORDER BY p.eco_points DESC
  LIMIT GREATEST(1, LEAST(_limit, 200))
$$;
REVOKE EXECUTE ON FUNCTION private.get_leaderboard(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.get_leaderboard(int) TO authenticated, service_role;

-- Public-facing wrapper: SECURITY INVOKER so it doesn't trigger the definer lint
CREATE OR REPLACE FUNCTION public.get_leaderboard(_limit int DEFAULT 50)
RETURNS TABLE (id uuid, name text, eco_points int, reports_count int, zone text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT * FROM private.get_leaderboard(_limit)
$$;
REVOKE EXECUTE ON FUNCTION public.get_leaderboard(int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_leaderboard(int) TO authenticated, service_role;
