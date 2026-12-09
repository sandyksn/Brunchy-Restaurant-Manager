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
-- Hardened in-place definition is applied through Supabase migration history.
-- The function is SECURITY DEFINER, callable only by service_role, and validates
-- active verified membership, phone match, non-combo eligible POS lines, bill minimum,
-- per-bill cap, activation-anchored 30-day cycle cap, idempotency and audit logging.
