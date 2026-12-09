with defs(name,price_paise,valid_days,terms) as (values
 ('Smart Monthly',29900,30,'{"plan_id":"smart_monthly","benefit_type":"membership_discount","discount_percent":5,"minimum_eligible_bill_paise":19900,"maximum_per_bill_paise":10000,"maximum_per_benefit_cycle_paise":40000,"cycle_days":30,"combo_exclusion":true}'::jsonb),
 ('Silver Annual',99900,365,'{"plan_id":"silver_annual","benefit_type":"membership_discount","discount_percent":5,"minimum_eligible_bill_paise":29900,"maximum_per_bill_paise":15000,"maximum_per_benefit_cycle_paise":30000,"cycle_days":30,"final_partial_cycle":"prorated","combo_exclusion":true}'::jsonb),
 ('Gold Annual',199900,365,'{"plan_id":"gold_annual","benefit_type":"membership_discount","discount_percent":10,"minimum_eligible_bill_paise":49900,"maximum_per_bill_paise":30000,"maximum_per_benefit_cycle_paise":60000,"cycle_days":30,"final_partial_cycle":"prorated","combo_exclusion":true,"birthday_treat_requires_owner_config":true}'::jsonb),
 ('Chai Lover Pass',99900,30,'{"plan_id":"chai_lover_30d","benefit_type":"free_item","eligible_item_name":"Kulhad Tea","daily_limit":4,"total_limit":120,"interval_hours":3,"timezone":"Asia/Kolkata","combo_exclusion":true}'::jsonb),
 ('Chai Lover Challenge – 7 Day Trial',9900,7,'{"campaign_id":"chai_trial_7d","benefit_type":"free_item","eligible_item_name":"Kulhad Tea","daily_limit":1,"total_limit":7,"interval_hours":0,"initial_issue_limit":100,"one_per_customer":true,"upgrade_coupon_paise":5000,"upgrade_plan_id":"chai_lover_30d","upgrade_window_days":7}'::jsonb),
 ('Bring a Friend Referral',0,30,'{"campaign_id":"bring_a_friend","benefit_type":"referral_coupon","coupon_each_paise":3000,"minimum_next_bill_paise":19900,"expiry_days":30,"qualifying_purchase":"first_paid_non_combo"}'::jsonb),
 ('Happy Hours',0,30,'{"campaign_id":"happy_hours","benefit_type":"item_discount","discount_percent":10,"minimum_eligible_bill_paise":14900,"maximum_per_bill_paise":5000,"timezone":"Asia/Kolkata","start_local":"15:00","end_local":"17:00","owner_selected_items_required":true,"exclude_combos":true,"exclude_already_discounted":true}'::jsonb),
 ('Brunchy Rewards Stamps',0,365,'{"campaign_id":"brunchy_rewards","benefit_type":"loyalty_stamps","spend_per_stamp_paise":10000,"stamps_awarded":1,"stamps_required":10,"coupon_value_paise":5000,"minimum_next_bill_paise":19900,"coupon_expiry_days":30,"exclude_combos":true}'::jsonb),
 ('Birthday Celebration',0,365,'{"campaign_id":"birthday_celebration","benefit_type":"birthday_reward","smart_coupon_paise":3000,"smart_minimum_bill_paise":19900,"silver_coupon_paise":5000,"silver_minimum_bill_paise":29900,"gold_minimum_bill_paise":49900,"gold_treat_requires_owner_config":true,"redemption_window_days":7,"once_per_membership_year":true}'::jsonb),
 ('Brunchy Social Star',0,30,'{"campaign_id":"social_star","benefit_type":"social_reward","reward_paise":3000,"minimum_next_bill_paise":19900,"expiry_days":30,"limit_per_customer_per_month":1,"staff_verification_required":true,"repost_consent_required":true}'::jsonb),
 ('Brunchy Lucky Bill',0,30,'{"campaign_id":"lucky_bill","benefit_type":"monthly_prize_draw","minimum_eligible_bill_paise":29900,"entries_per_bill":1,"monthly_winner_count":1,"prize_budget_cap_paise":49900,"legal_review_required":true,"disabled_until_owner_approval":true}'::jsonb)
)
insert into public.campaign_versions(campaign_id,version,terms,selling_price_paise,valid_days)
select c.id,1,d.terms,d.price_paise,d.valid_days from defs d join public.campaigns c on c.name=d.name
where not exists(select 1 from public.campaign_versions v where v.campaign_id=c.id);
insert into public.campaign_eligible_items(campaign_version_id,menu_item_id,item_name_snapshot,benefit_type,benefit_value,max_quantity)
select v.id,m.id,m.name,'free_item',0,1 from public.campaign_versions v
join public.campaigns c on c.id=v.campaign_id join public.menu_items m on m.name='Kulhad Tea' and m.is_available=true
where c.name in ('Chai Lover Pass','Chai Lover Challenge – 7 Day Trial')
and not exists(select 1 from public.campaign_eligible_items e where e.campaign_version_id=v.id and e.menu_item_id=m.id);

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
