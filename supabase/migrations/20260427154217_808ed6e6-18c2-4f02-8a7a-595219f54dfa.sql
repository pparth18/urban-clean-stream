
-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('citizen', 'admin', 'worker');
CREATE TYPE public.report_status AS ENUM ('pending', 'assigned', 'in_progress', 'resolved');
CREATE TYPE public.report_priority AS ENUM ('low', 'medium', 'high');

-- ============ USER ROLES (separate, secure) ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Users can view their own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins can view all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins can manage roles" ON public.user_roles
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  role public.app_role NOT NULL DEFAULT 'citizen',
  eco_points INTEGER NOT NULL DEFAULT 0,
  reports_count INTEGER NOT NULL DEFAULT 0,
  zone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Profiles readable by authenticated" ON public.profiles
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "Admins can update any profile" ON public.profiles
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Auto-create profile + default citizen role on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email
  );
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'citizen');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- updated_at touch
CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;
CREATE TRIGGER profiles_touch BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ============ CREWS & FLEET ============
CREATE TABLE public.crews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  zone TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  current_lat DOUBLE PRECISION,
  current_lng DOUBLE PRECISION,
  last_seen TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.crews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Crews readable by authenticated" ON public.crews
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage crews" ON public.crews
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Workers update own crew location" ON public.crews
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'worker'))
  WITH CHECK (public.has_role(auth.uid(), 'worker'));

CREATE TABLE public.crew_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  crew_id UUID NOT NULL REFERENCES public.crews(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(crew_id, user_id)
);
ALTER TABLE public.crew_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Crew members readable by authenticated" ON public.crew_members
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage crew members" ON public.crew_members
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.fleet (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_name TEXT NOT NULL,
  plate TEXT NOT NULL,
  crew_id UUID REFERENCES public.crews(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'idle',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.fleet ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Fleet readable by authenticated" ON public.fleet
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage fleet" ON public.fleet
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ WASTE REPORTS ============
CREATE TABLE public.waste_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  waste_type TEXT NOT NULL,
  ai_confidence NUMERIC,
  ai_notes TEXT,
  description TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  address TEXT,
  photo_url TEXT NOT NULL,
  status public.report_status NOT NULL DEFAULT 'pending',
  priority public.report_priority NOT NULL DEFAULT 'medium',
  assigned_crew UUID REFERENCES public.crews(id) ON DELETE SET NULL,
  sla_deadline TIMESTAMPTZ,
  resolution_photo_url TEXT,
  resolved_at TIMESTAMPTZ,
  rating INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.waste_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Citizens view own reports" ON public.waste_reports
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins view all reports" ON public.waste_reports
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Workers view assigned reports" ON public.waste_reports
  FOR SELECT TO authenticated USING (
    public.has_role(auth.uid(), 'worker') AND
    assigned_crew IN (SELECT crew_id FROM public.crew_members WHERE user_id = auth.uid())
  );
CREATE POLICY "Citizens insert own reports" ON public.waste_reports
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Citizens rate own resolved reports" ON public.waste_reports
  FOR UPDATE TO authenticated USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins update any report" ON public.waste_reports
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Workers update assigned reports" ON public.waste_reports
  FOR UPDATE TO authenticated USING (
    public.has_role(auth.uid(), 'worker') AND
    assigned_crew IN (SELECT crew_id FROM public.crew_members WHERE user_id = auth.uid())
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'worker') AND
    assigned_crew IN (SELECT crew_id FROM public.crew_members WHERE user_id = auth.uid())
  );

CREATE TRIGGER waste_reports_touch BEFORE UPDATE ON public.waste_reports
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- Auto-set SLA deadline (24h default) and award eco-points
CREATE OR REPLACE FUNCTION public.handle_new_report()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.sla_deadline IS NULL THEN
    NEW.sla_deadline := now() + INTERVAL '24 hours';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER waste_reports_before_insert BEFORE INSERT ON public.waste_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_report();

CREATE OR REPLACE FUNCTION public.award_eco_points()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.profiles
  SET eco_points = eco_points + 10,
      reports_count = reports_count + 1
  WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER waste_reports_after_insert AFTER INSERT ON public.waste_reports
  FOR EACH ROW EXECUTE FUNCTION public.award_eco_points();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.waste_reports;
ALTER PUBLICATION supabase_realtime ADD TABLE public.crews;
ALTER TABLE public.waste_reports REPLICA IDENTITY FULL;
ALTER TABLE public.crews REPLICA IDENTITY FULL;

-- ============ SCHEDULE & TIPS ============
CREATE TABLE public.pickup_schedule (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone TEXT NOT NULL,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  waste_type TEXT NOT NULL,
  pickup_time TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.pickup_schedule ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Schedule readable by authenticated" ON public.pickup_schedule
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage schedule" ON public.pickup_schedule
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.eco_tips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  category TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.eco_tips ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tips readable by everyone" ON public.eco_tips
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage tips" ON public.eco_tips
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- ============ STORAGE BUCKET ============
INSERT INTO storage.buckets (id, name, public) VALUES ('waste-photos', 'waste-photos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Waste photos publicly readable" ON storage.objects
  FOR SELECT USING (bucket_id = 'waste-photos');
CREATE POLICY "Authenticated can upload waste photos" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'waste-photos');
CREATE POLICY "Users update own waste photos" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'waste-photos' AND owner = auth.uid());
CREATE POLICY "Users delete own waste photos" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'waste-photos' AND owner = auth.uid());
