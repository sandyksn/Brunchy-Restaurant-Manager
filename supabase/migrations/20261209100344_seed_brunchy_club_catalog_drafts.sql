with defs(name,description,campaign_type) as (values
 ('Smart Monthly','30-day membership with 5% eligible-item discount','membership'),
 ('Silver Annual','365-day membership with 5% eligible-item discount','membership'),
 ('Gold Annual','365-day membership with 10% eligible-item discount','membership'),
 ('Chai Lover Pass','30-day Kulhad Tea pass: 4/day, 3-hour gap, 120 total','subscription'),
 ('Chai Lover Challenge – 7 Day Trial','7-day trial: one Kulhad Tea daily, maximum seven','trial_pass'),
 ('Bring a Friend Referral','₹30 coupon each after a qualifying first paid non-combo purchase','referral_coupon'),
 ('Happy Hours','Daily 3 PM–5 PM: owner-selected items, 10% off','item_discount'),
 ('Brunchy Rewards Stamps','One stamp per ₹100 eligible net paid spend; 10 stamps unlock ₹50','loyalty_stamps'),
 ('Birthday Celebration','Member birthday reward; exact Gold treat requires owner setup','birthday_reward'),
 ('Brunchy Social Star','₹30 reward after verified original visit post','social_reward'),
 ('Brunchy Lucky Bill','Prize campaign disabled pending local legal/tax review','monthly_prize_draw')
)
insert into public.campaigns(name,description,campaign_type,status)
select name,description,campaign_type,'draft' from defs d
where not exists(select 1 from public.campaigns c where c.name=d.name);