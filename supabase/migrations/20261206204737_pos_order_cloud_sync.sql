-- Phase 1: idempotent cloud sync for locally completed POS sales.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS client_order_id text;

CREATE UNIQUE INDEX IF NOT EXISTS orders_client_order_id_uidx
  ON public.orders(client_order_id)
  WHERE client_order_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.pos_order_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  client_order_id text NOT NULL,
  method text NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (client_order_id, method, amount)
);
ALTER TABLE public.pos_order_payments ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.pos_sync_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_order_id text NOT NULL UNIQUE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL CHECK (status IN ('synced','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  details jsonb NOT NULL DEFAULT '{}'::jsonb
);
ALTER TABLE public.pos_sync_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.record_pos_order(p_order jsonb, p_actor_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_client_id text := p_order->>'clientOrderId';
  v_order_id uuid;
  v_existing uuid;
  v_item jsonb;
  v_payment jsonb;
  v_menu_id uuid;
  v_total numeric(12,2);
  v_subtotal numeric(12,2);
  v_tax numeric(12,2);
  v_discount numeric(12,2);
  v_created timestamptz;
  v_order_type text;
  v_fulfillment text;
BEGIN
  IF p_actor_user_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.staff_profiles
    WHERE user_id = p_actor_user_id AND is_active = true
      AND role IN ('owner','manager','staff')
  ) THEN
    RAISE EXCEPTION 'active_staff_profile_required';
  END IF;

  IF v_client_id IS NULL OR length(v_client_id) < 16 OR length(v_client_id) > 80 THEN
    RAISE EXCEPTION 'invalid_client_order_id';
  END IF;
  IF jsonb_typeof(p_order->'items') <> 'array'
     OR jsonb_array_length(p_order->'items') < 1 THEN
    RAISE EXCEPTION 'order_items_required';
  END IF;

  v_total := (p_order->>'total')::numeric;
  v_subtotal := COALESCE((p_order->>'subtotal')::numeric, v_total);
  v_tax := COALESCE((p_order->>'tax')::numeric, 0);
  v_discount := COALESCE((p_order->>'discount')::numeric, 0);
  v_created := COALESCE((p_order->>'createdAt')::timestamptz, now());
  v_fulfillment := COALESCE(NULLIF(p_order->>'fulfillmentType',''), 'dine_in');
  v_order_type := CASE WHEN v_fulfillment = 'delivery' THEN 'delivery' ELSE 'pickup' END;

  IF v_total < 0 OR v_subtotal < 0 OR v_tax < 0 OR v_discount < 0 THEN
    RAISE EXCEPTION 'negative_order_amount';
  END IF;

  INSERT INTO public.orders (
    customer_name, phone, order_type, total_amount, status, payment_status,
    subtotal, tax_amount, discount_amount, fulfillment_type, created_at,
    client_order_id, notes
  ) VALUES (
    COALESCE(NULLIF(p_order->>'customerName',''), 'Walk-in'),
    COALESCE(p_order->>'customerPhone',''),
    v_order_type, v_total, 'completed', 'paid',
    v_subtotal, v_tax, v_discount, v_fulfillment, v_created,
    v_client_id, 'Synced from Brunchy Android POS'
  )
  ON CONFLICT (client_order_id) WHERE client_order_id IS NOT NULL DO NOTHING
  RETURNING id INTO v_order_id;

  IF v_order_id IS NULL THEN
    SELECT id INTO v_existing FROM public.orders WHERE client_order_id = v_client_id;
    RETURN jsonb_build_object('ok', true, 'duplicate', true, 'orderId', v_existing);
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_order->'items')
  LOOP
    IF COALESCE(NULLIF(v_item->>'name',''),'') = ''
       OR COALESCE((v_item->>'quantity')::integer,0) < 1
       OR COALESCE((v_item->>'unitPrice')::numeric,0) < 0 THEN
      RAISE EXCEPTION 'invalid_order_item';
    END IF;

    SELECT id INTO v_menu_id
    FROM public.menu_items
    WHERE lower(name) = lower(v_item->>'name')
    ORDER BY is_available DESC, updated_at DESC NULLS LAST
    LIMIT 1;

    INSERT INTO public.order_items (
      order_id, menu_item_id, item_name, unit_price, quantity, line_total, kitchen_status
    ) VALUES (
      v_order_id, v_menu_id, v_item->>'name',
      (v_item->>'unitPrice')::numeric, (v_item->>'quantity')::integer,
      ((v_item->>'unitPrice')::numeric * (v_item->>'quantity')::integer), 'queued'
    );
  END LOOP;

  IF jsonb_typeof(p_order->'payments') = 'array' THEN
    FOR v_payment IN SELECT value FROM jsonb_array_elements(p_order->'payments')
    LOOP
      INSERT INTO public.pos_order_payments(order_id, client_order_id, method, amount)
      VALUES (v_order_id, v_client_id,
        COALESCE(NULLIF(v_payment->>'method',''),'other'),
        COALESCE((v_payment->>'amount')::numeric,0));
    END LOOP;
  END IF;

  INSERT INTO public.pos_sync_events(client_order_id, order_id, actor_user_id, status)
  VALUES (v_client_id, v_order_id, p_actor_user_id, 'synced');

  RETURN jsonb_build_object('ok', true, 'duplicate', false, 'orderId', v_order_id);
END;
$$;

REVOKE ALL ON FUNCTION public.record_pos_order(jsonb, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_pos_order(jsonb, uuid) TO service_role;
