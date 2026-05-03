ALTER TABLE public.pickup_schedule REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pickup_schedule;