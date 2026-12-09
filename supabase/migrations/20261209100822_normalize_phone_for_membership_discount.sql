CREATE OR REPLACE FUNCTION public.apply_membership_discount(p_subscription_id uuid, p_order_id uuid, p_request_id uuid, p_actor_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  s public.campaign_subscriptions%rowtype;
  v_terms jsonb;
  v_now timestamptz:=clock_timestamp();
  v_cycle_no integer;
  v_cycle_start timestamptz;
  v_cycle_end timestamptz;
  v_active_days integer;
  v_cycle_cap bigint;
  v_used bigint;
  v_percent numeric;
  v_min_bill bigint;
  v_bill_cap bigint;
  v_eligible bigint;
  v_discount bigint;
  v_cycle_id uuid;
  v_order public.orders%rowtype;
  v_existing public.membership_discount_redemptions%rowtype;
begin
  if p_subscription_id is null or p_order_id is null or p_request_id is null or p_actor_user_id is null then
    return jsonb_build_object('ok',false,'reason','invalid_request');
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_subscription_id::text,0));
  select * into s from public.campaign_subscriptions where id=p_subscription_id for update;
  if not found then return jsonb_build_object('ok',false,'reason','membership_not_found'); end if;
  if s.payment_status<>'verified' or s.status<>'active' then return jsonb_build_object('ok',false,'reason','membership_not_active'); end if;
  if s.activated_at is null or s.activated_at>v_now or s.expires_at is null or s.expires_at<=v_now then return jsonb_build_object('ok',false,'reason','membership_expired'); end if;
  select * into v_existing from public.membership_discount_redemptions where order_id=p_order_id or request_id=p_request_id;
  if found then return jsonb_build_object('ok',true,'duplicate',true,'discount_paise',v_existing.discount_paise,'order_id',v_existing.order_id,'status',v_existing.status); end if;
  select * into v_order from public.orders where id=p_order_id for update;
  if not found then return jsonb_build_object('ok',false,'reason','order_not_found'); end if;
  if v_order.payment_status<>'pending' or coalesce(v_order.discount_amount,0)<>0 or v_order.status='cancelled' then
    return jsonb_build_object('ok',false,'reason','order_not_eligible_or_already_discounted');
  end if;
  if right(regexp_replace(coalesce(v_order.phone,''),'[^0-9]','','g'),10)<>s.customer_phone then
    return jsonb_build_object('ok',false,'reason','customer_phone_mismatch');
  end if;
  select cv.terms into v_terms from public.campaign_versions cv where cv.id=s.campaign_version_id;
  if v_terms is null or v_terms->>'benefit_type'<>'membership_discount' then return jsonb_build_object('ok',false,'reason','not_a_discount_membership'); end if;
  v_percent:=nullif(v_terms->>'discount_percent','')::numeric;
  v_min_bill:=nullif(v_terms->>'minimum_eligible_bill_paise','')::bigint;
  v_bill_cap:=nullif(v_terms->>'maximum_per_bill_paise','')::bigint;
  if v_percent is null or v_percent<=0 or v_percent>100 or v_min_bill is null or v_bill_cap is null then return jsonb_build_object('ok',false,'reason','membership_terms_invalid'); end if;
  select coalesce(sum(round(oi.line_total*100)::bigint),0) into v_eligible
  from public.order_items oi join public.menu_items mi on mi.id=oi.menu_item_id
  where oi.order_id=p_order_id and not coalesce(mi.is_combo,false)
    and lower(coalesce(mi.category,'')) not in ('combo','combos');
  if v_eligible<v_min_bill then return jsonb_build_object('ok',false,'reason','minimum_eligible_bill_not_met','eligible_subtotal_paise',v_eligible,'minimum_eligible_bill_paise',v_min_bill); end if;
  v_cycle_no:=floor(extract(epoch from (v_now-s.activated_at))/(30*86400))::integer;
  v_cycle_start:=s.activated_at+make_interval(days=>v_cycle_no*30);
  v_cycle_end:=least(s.activated_at+make_interval(days=>(v_cycle_no+1)*30),s.expires_at);
  v_active_days:=greatest(1,ceil(extract(epoch from (v_cycle_end-v_cycle_start))/86400)::integer);
  v_cycle_cap:=floor((nullif(v_terms->>'maximum_per_benefit_cycle_paise','')::numeric)*least(30,v_active_days)/30)::bigint;
  if v_cycle_cap is null or v_cycle_cap<0 then return jsonb_build_object('ok',false,'reason','cycle_cap_invalid'); end if;
  insert into public.membership_benefit_cycles(subscription_id,cycle_number,starts_at,ends_at,cap_paise)
  values(s.id,v_cycle_no,v_cycle_start,v_cycle_end,v_cycle_cap) on conflict(subscription_id,cycle_number) do nothing;
  select id,used_paise into v_cycle_id,v_used from public.membership_benefit_cycles
  where subscription_id=s.id and cycle_number=v_cycle_no for update;
  v_discount:=least(floor(v_eligible*v_percent/100)::bigint,v_bill_cap,greatest(0,v_cycle_cap-v_used));
  if v_discount<=0 then return jsonb_build_object('ok',false,'reason','membership_cycle_cap_exhausted','cycle_cap_paise',v_cycle_cap,'used_paise',v_used); end if;
  update public.membership_benefit_cycles set used_paise=used_paise+v_discount where id=v_cycle_id;
  update public.orders set discount_amount=(v_discount::numeric/100),
    total_amount=greatest(0,coalesce(subtotal,0)+coalesce(tax_amount,0)-(v_discount::numeric/100)) where id=p_order_id;
  insert into public.membership_discount_redemptions(subscription_id,cycle_id,order_id,request_id,customer_phone,eligible_subtotal_paise,discount_paise,discount_percent,actor_user_id)
  values(s.id,v_cycle_id,p_order_id,p_request_id,s.customer_phone,v_eligible,v_discount,v_percent,p_actor_user_id);
  insert into public.campaign_audit_logs(campaign_id,subscription_id,actor_user_id,action,details)
  values(s.campaign_id,s.id,p_actor_user_id,'membership_discount_applied',jsonb_build_object('order_id',p_order_id,'eligible_subtotal_paise',v_eligible,'discount_paise',v_discount,'cycle_number',v_cycle_no,'request_id',p_request_id));
  return jsonb_build_object('ok',true,'discount_paise',v_discount,'eligible_subtotal_paise',v_eligible,'cycle_cap_paise',v_cycle_cap,'used_paise',v_used+v_discount,'remaining_cycle_cap_paise',v_cycle_cap-v_used-v_discount,'cycle_number',v_cycle_no,'order_id',p_order_id);
end; $function$

revoke all on function public.apply_membership_discount(uuid,uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.apply_membership_discount(uuid,uuid,uuid,uuid) to service_role;
