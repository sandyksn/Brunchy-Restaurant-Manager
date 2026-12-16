-- Website and QR orders must be visible to authenticated active restaurant staff
-- through Supabase Realtime. This migration is safe to re-run.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
END $$;

DROP POLICY IF EXISTS orders_select_active_staff_realtime ON public.orders;
CREATE POLICY orders_select_active_staff_realtime
ON public.orders
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.staff_profiles p
    WHERE p.user_id = (SELECT auth.uid())
      AND p.is_active = true
      AND p.role IN ('owner', 'manager', 'staff')
  )
);
