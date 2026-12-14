-- Prevent anonymous Auth sessions from reading shared order acknowledgements.
DROP POLICY IF EXISTS "active staff can read order acknowledgements" ON public.order_acknowledgements;
CREATE POLICY "active staff can read order acknowledgements"
  ON public.order_acknowledgements FOR SELECT TO authenticated
  USING (
    (SELECT auth.jwt() ->> 'is_anonymous') IS DISTINCT FROM 'true'
    AND EXISTS (
      SELECT 1 FROM public.staff_profiles p
      WHERE p.user_id = (SELECT auth.uid())
        AND p.is_active = true
        AND p.role IN ('owner','manager','staff')
    )
  );
