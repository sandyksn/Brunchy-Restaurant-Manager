CREATE TABLE IF NOT EXISTS public.menu_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.menu_modifier_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  min_select integer NOT NULL DEFAULT 0 CHECK(min_select>=0),
  max_select integer NOT NULL DEFAULT 1 CHECK(max_select>=min_select),
  is_required boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.menu_modifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.menu_modifier_groups(id) ON DELETE CASCADE,
  name text NOT NULL,
  price_delta numeric(12,2) NOT NULL DEFAULT 0 CHECK(price_delta>=0),
  is_available boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(group_id,name)
);
CREATE TABLE IF NOT EXISTS public.menu_item_modifier_groups (
  menu_item_id uuid NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.menu_modifier_groups(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY(menu_item_id,group_id)
);
ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_modifier_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_item_modifier_groups ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS menu_modifiers_group_available_idx ON public.menu_modifiers(group_id,is_available);
CREATE INDEX IF NOT EXISTS menu_item_modifier_groups_item_idx ON public.menu_item_modifier_groups(menu_item_id,sort_order);
-- record_pos_order updated in this migration to validate bill math, split payments and fulfillment metadata.

CREATE OR REPLACE FUNCTION public.record_pos_order(p_order jsonb, p_actor_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_client_id text := p_order->>'clientOrderId';
  v_order_id uuid; v_existing uuid; v_item jsonb; v_payment jsonb; v_menu_id uuid;
  v_total numeric(12,2); v_subtotal numeric(12,2); v_tax numeric(12,2); v_discount numeric(12,2);
  v_created timestamptz; v_order_type text; v_fulfillment text; v_payment_sum numeric(12,2):=0;
BEGIN
  IF p_actor_user_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.staff_profiles WHERE user_id=p_actor_user_id AND is_active=true AND role IN ('owner','manager','staff')
  ) THEN RAISE EXCEPTION 'active_staff_profile_required'; END IF;
  IF v_client_id IS NULL OR length(v_client_id)<16 OR length(v_client_id)>80 THEN RAISE EXCEPTION 'invalid_client_order_id'; END IF;
  IF jsonb_typeof(p_order->'items') <> 'array' OR jsonb_array_length(p_order->'items')<1 THEN RAISE EXCEPTION 'order_items_required'; END IF;
  v_total := (p_order->>'total')::numeric;
  v_subtotal := COALESCE((p_order->>'subtotal')::numeric,v_total);
  v_tax := COALESCE((p_order->>'tax')::numeric,0);
  v_discount := COALESCE((p_order->>'discount')::numeric,0);
  v_created := COALESCE((p_order->>'createdAt')::timestamptz,now());
  v_fulfillment := COALESCE(NULLIF(p_order->>'fulfillmentType',''),'dine_in');
  v_order_type := CASE WHEN v_fulfillment='delivery' THEN 'delivery' WHEN v_fulfillment='takeaway' THEN 'takeaway' WHEN v_fulfillment='pickup' THEN 'pickup' ELSE 'dine_in' END;
  IF v_total<0 OR v_subtotal<0 OR v_tax<0 OR v_discount<0 OR v_total<>round(v_subtotal-v_discount+v_tax,2) THEN RAISE EXCEPTION 'invalid_bill_totals'; END IF;
  IF jsonb_typeof(p_order->'payments')='array' THEN
    SELECT COALESCE(SUM((value->>'amount')::numeric),0) INTO v_payment_sum FROM jsonb_array_elements(p_order->'payments');
    IF abs(v_payment_sum-v_total)>0.009 THEN RAISE EXCEPTION 'payment_total_mismatch'; END IF;
  ELSE RAISE EXCEPTION 'payment_details_required'; END IF;
  INSERT INTO public.orders(customer_name,phone,order_type,total_amount,status,payment_status,subtotal,tax_amount,discount_amount,fulfillment_type,table_number,created_at,client_order_id,notes)
  VALUES(COALESCE(NULLIF(p_order->>'customerName',''),'Walk-in'),COALESCE(p_order->>'customerPhone',''),v_order_type,v_total,'completed','paid',v_subtotal,v_tax,v_discount,v_fulfillment,NULLIF(p_order->>'tableNumber',''),v_created,v_client_id,COALESCE(p_order->>'notes','Synced from Brunchy POS'))
  ON CONFLICT (client_order_id) WHERE client_order_id IS NOT NULL DO NOTHING RETURNING id INTO v_order_id;
  IF v_order_id IS NULL THEN
    SELECT id INTO v_existing FROM public.orders WHERE client_order_id=v_client_id;
    RETURN jsonb_build_object('ok',true,'duplicate',true,'orderId',v_existing);
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_order->'items') LOOP
    IF COALESCE(NULLIF(v_item->>'name',''),'')='' OR COALESCE((v_item->>'quantity')::integer,0)<1 OR COALESCE((v_item->>'unitPrice')::numeric,0)<0 THEN RAISE EXCEPTION 'invalid_order_item'; END IF;
    SELECT id INTO v_menu_id FROM public.menu_items WHERE lower(name)=lower(v_item->>'name') ORDER BY is_available DESC,updated_at DESC NULLS LAST LIMIT 1;
    INSERT INTO public.order_items(order_id,menu_item_id,item_name,unit_price,quantity,line_total,kitchen_status)
    VALUES(v_order_id,v_menu_id,v_item->>'name',(v_item->>'unitPrice')::numeric,(v_item->>'quantity')::integer,((v_item->>'unitPrice')::numeric*(v_item->>'quantity')::integer),'queued');
  END LOOP;
  FOR v_payment IN SELECT value FROM jsonb_array_elements(p_order->'payments') LOOP
    INSERT INTO public.pos_order_payments(order_id,client_order_id,method,amount)
    VALUES(v_order_id,v_client_id,COALESCE(NULLIF(v_payment->>'method',''),'other'),COALESCE((v_payment->>'amount')::numeric,0));
  END LOOP;
  INSERT INTO public.pos_sync_events(client_order_id,order_id,actor_user_id,status) VALUES(v_client_id,v_order_id,p_actor_user_id,'synced');
  RETURN jsonb_build_object('ok',true,'duplicate',false,'orderId',v_order_id);
END; $$;
REVOKE ALL ON FUNCTION public.record_pos_order(jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_pos_order(jsonb,uuid) TO service_role;
