-- Server-side staff push registration and shared order acknowledgement.
CREATE TABLE IF NOT EXISTS public.staff_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expo_push_token text NOT NULL UNIQUE,
  platform text NOT NULL DEFAULT 'android' CHECK (platform IN ('android','ios')),
  device_id text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS staff_push_tokens_active_idx
  ON public.staff_push_tokens(is_active) WHERE is_active = true;
ALTER TABLE public.staff_push_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.staff_push_tokens FROM anon, authenticated;
GRANT ALL ON TABLE public.staff_push_tokens TO service_role;

CREATE TABLE IF NOT EXISTS public.order_acknowledgements (
  order_id uuid PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  acknowledged_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  acknowledged_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_acknowledgements_actor_idx
  ON public.order_acknowledgements(acknowledged_by, acknowledged_at DESC);
ALTER TABLE public.order_acknowledgements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_acknowledgements FROM anon, authenticated;
GRANT SELECT ON TABLE public.order_acknowledgements TO authenticated;
GRANT ALL ON TABLE public.order_acknowledgements TO service_role;
CREATE POLICY "active staff can read order acknowledgements"
  ON public.order_acknowledgements FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.staff_profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND p.is_active = true
      AND p.role IN ('owner','manager','staff')
  ));
DO $brunchy$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'order_acknowledgements'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_acknowledgements;
  END IF;
END $brunchy$;
