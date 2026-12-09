# BRUNCHY CLUB — Master Business & Implementation Specification

**Brand:** Brunchy Restaurant  
**Program:** BRUNCHY CLUB — Eat More. Save More. Enjoy More.  
**Timezone:** Asia/Kolkata  
**Currency:** INR  
**Status:** Ready for owner review and implementation; not yet activated for live customer sales.

## 1. Source of truth

The canonical machine-readable configuration is `/brunchy-club.json`. Website and Android app must read the same plan and campaign values. Do not duplicate prices or rules in separate front-end components. The app must enforce all eligibility and redemption rules server-side/database-side, not only in the UI.

## 2. Membership plans

| Plan | Fee | Validity | Discount | Minimum eligible bill | Max per bill | Max per 30-day benefit cycle |
|---|---:|---:|---:|---:|---:|---:|
| Smart Monthly | ₹299 | 30 days | 5% | ₹199 | ₹100 | ₹400 |
| Silver Annual | ₹999 | 365 days | 5% | ₹299 | ₹150 | ₹300 |
| Gold Annual | ₹1,999 | 365 days | 10% | ₹499 | ₹300 | ₹600 |
| Chai Lover Pass | ₹999 | 30 days | Tea benefit | — | — | 4 cups/day; 120 total |

### Discount-cycle calculation
- Each benefit cycle starts at membership activation and lasts 30 days.
- Annual plans have twelve full 30-day cycles and a final five-day partial cycle.
- The final partial cycle's cap is prorated by active days: Silver ₹50; Gold ₹100 for a five-day remainder.
- Unused discount cap never rolls over.
- Membership discount formula: minimum of (eligible subtotal × discount rate, per-bill cap, remaining cycle cap).
- Check minimum bill against eligible subtotal before discount.
- Store money as integer paise; round discount down to the nearest paise.

### Chai Lover Pass
- Fee ₹999; 30-day validity.
- Kulhad Tea only; up to four cups per local calendar day.
- At least three hours between successful redemptions.
- Maximum 120 redemptions over the pass validity.
- Personal QR and mobile verification; no transfer, no carry-forward.
- Each redemption must be recorded atomically to prevent duplicate scans or concurrent over-redemption.
- At ₹5 assumed direct tea cost per cup, maximum direct tea cost is ₹600 and gross contribution from the ₹999 pass is ₹399 before labour, fuel, packaging and other overhead. This is a planning assumption; verify actual fully-loaded cup cost before launch.

## 3. Campaign catalogue

### C01 — Chai Lover Challenge (7-Day Trial)
- Price ₹99; seven days; one Kulhad Tea per day; maximum seven cups.
- Initial pilot limit: 100 passes; one per customer.
- After trial completion, issue a ₹50 coupon toward Chai Lover Pass purchase if purchased within seven days.
- Trial and upgrade coupon cannot be exchanged for cash or combined with another offer.

### C02 — Bring a Friend Referral
- Referrer and referred customer each receive a ₹30 coupon.
- Issue only after the referred customer completes their first paid, eligible, non-combo purchase.
- Coupon requires a later eligible bill of at least ₹199; one use; expires after 30 days.
- Block self-referrals, duplicate mobile numbers and repeated first-purchase claims.

### C03 — Happy Hours
- Daily, 3:00 PM–5:00 PM Asia/Kolkata.
- 10% off owner-selected high-margin regular menu items.
- Minimum eligible subtotal ₹149; maximum discount ₹50 per bill.
- Exclude combos and already-discounted items; cannot stack with membership discount or another coupon.

### C04 — Brunchy Rewards Stamps
- One stamp for each ₹100 of cumulative eligible net paid spend on regular non-combo items.
- Ten stamps unlock a ₹50 coupon.
- Coupon requires a later eligible bill of at least ₹199 and expires after 30 days.
- Do not award stamps on tax, delivery, tips, complimentary items, combo items or the coupon-discounted portion.
- Stamps may accrue on a membership-discounted bill based on eligible net amount paid, but a stamp coupon cannot be redeemed on the same bill as a membership discount.

### C05 — Birthday Celebration
- Requires active membership and verified date of birth.
- Smart: ₹30 coupon, minimum eligible bill ₹199.
- Silver: ₹50 coupon, minimum eligible bill ₹299.
- Gold: one owner-configured birthday treat, minimum eligible bill ₹499. Owner must select the exact item and approve its cost before enabling Gold birthday reward.
- One reward per membership year; redemption window is seven days around the verified birthday; no stacking.

### C06 — Brunchy Social Star
- Customer posts an original photo/reel/story from a genuine visit and tags Brunchy.
- Staff verifies the post; issue ₹30 coupon for a later eligible bill of at least ₹199.
- Maximum one reward per customer per month; expires after 30 days.
- Obtain separate permission before Brunchy republishes customer content.

### C07 — Brunchy Lucky Bill
- Proposed entry for each eligible non-combo bill of ₹299 or more; one entry per bill.
- One monthly winner; prize selected from Burger, Momos or a ₹499 Brunchy voucher.
- **Disabled by default** until the owner publishes complete rules and obtains local legal/tax review for purchase-linked prize promotion requirements. Do not activate by merely toggling the UI.

## 4. Combo exclusion — mandatory

Every item/offer marked `is_combo=true` or `category=combo` is excluded from:
- Membership discounts;
- Happy Hours and other campaign discounts;
- Referral, birthday, social and stamp-reward coupons;
- Stamp earning;
- Tea Pass redemption.

This rule applies to existing and future combos, including Couple, Friends, Family, Group, Burger & Date, Burger & Momos and any new combo. Combo pricing remains separate. Do not stack any offer on a combo unless the owner explicitly creates a separately approved campaign rule.

## 5. Universal checkout and redemption rules

1. Check customer identity, active status, validity and remaining cycle cap.
2. Calculate eligible subtotal from published regular food/beverage items only, before discount and excluding combos, taxes, delivery, tips and non-item charges.
3. Check minimum bill.
4. Apply at most one benefit: either a membership discount or one campaign discount/coupon.
5. Do not apply membership discount to a bill already using Happy Hours, referral, birthday, social or stamp coupon.
6. Stamp accrual is separate from coupon redemption and is calculated only on eligible net paid amount.
7. Persist an immutable redemption ledger row with customer, bill, plan/campaign, amount, timestamp, operator and reversal link.
8. Refunds, voids and bill cancellations must reverse discount consumption, coupon use, stamp accrual and Tea Pass redemption using compensating ledger entries; never silently delete history.
9. Apply role permissions and audit logs to manual overrides, coupon issuance, reward changes and campaign activation.
10. Taxes must follow the owner's accountant-approved tax setup. Do not hard-code tax rates.

## 6. Website requirements

- Add a public BRUNCHY CLUB page linked from the homepage.
- Display plan cards, fees, validity, minimum bills, per-bill and per-cycle caps, Tea Pass limits, campaign cards and combo exclusions.
- Show full terms before a customer submits a membership enquiry or payment.
- Do not show a fake online checkout. Enable purchase only after a real payment provider and server-side order verification are connected.
- Load plan/campaign content from `brunchy-club.json`; never maintain a second hard-coded price list.

## 7. Android app requirements

Add a **Campaigns & Memberships** module with:
- Owner: create/edit/pause plans and campaigns, choose eligible menu items, configure campaign dates/budgets and approve rewards.
- Cashier: search customer, sell/activate membership, scan QR, apply eligible benefit and see remaining cap.
- Campaign Manager: verify referrals/social posts, issue coupons and manage campaign limits.
- Customer: membership card, QR, active benefits, cycle cap, stamps, coupon wallet, Tea Pass daily/total balance, expiry and visit history.
- POS: enforce the same eligibility/discount engine as the website and server.
- Reports: membership sales, discount liability, redeemed benefits, tea redemption/cost, campaign acquisition, repeat visits and contribution after food cost.

## 8. Minimum data model

- `membership_plans`: id, name, price_paise, validity_days, status, config_json, version.
- `customer_memberships`: id, customer_id, plan_id, starts_at, expires_at, status, qr_token_hash.
- `membership_benefit_cycles`: membership_id, cycle_start, cycle_end, cap_paise, used_paise.
- `campaigns`: id, code, name, type, starts_at, ends_at, status, budget_paise, config_json.
- `coupons`: id, customer_id, campaign_id, code_hash, value_paise, min_bill_paise, expires_at, status.
- `redemptions`: id, customer_id, bill_id, benefit_type, benefit_id, discount_paise, created_at, operator_id, reversal_of.
- `tea_pass_redemptions`: membership_id, local_date, redeemed_at, item_id, bill_id, operator_id, idempotency_key.
- `loyalty_stamp_ledger`: customer_id, bill_id, stamps_delta, eligible_spend_paise, reversal_of.
- `referrals`: referrer_customer_id, referred_customer_id, qualifying_bill_id, status.
- `campaign_budget_ledger`: campaign_id, amount_paise, event_type, reference_id.
- `audit_log`: actor_id, action, entity_type, entity_id, before_json, after_json, created_at.

Use database transactions and unique/idempotency constraints for QR redemption, coupon use and referral qualification. Enforce authorization in backend/database policies, not only client screens.

## 9. Acceptance tests

- Smart ₹299: ₹199 bill qualifies; ₹198.99 does not; 5% applied; never more than ₹100 per bill or ₹400 per cycle.
- Silver ₹999: ₹299 qualifies; max ₹150 per bill and ₹300 per full cycle; final five-day cap ₹50.
- Gold ₹1,999: ₹499 qualifies; max ₹300 per bill and ₹600 per full cycle; final five-day cap ₹100.
- A ₹4,000 eligible bill gives Smart ₹100, Silver ₹150, Gold ₹300, subject to remaining cycle cap.
- Combo-only bill receives no membership discount, coupon, stamp or Tea Pass item.
- Chai Pass allows four cups on one local day, rejects a fifth, rejects a redemption less than three hours after the previous one, and rejects cup 121.
- Referral reward is not issued before the referred customer's qualifying paid bill.
- Coupon cannot be reused, expired, transferred or combined with a membership discount.
- Concurrent duplicate QR scans produce only one redemption.
- Refund/void reverses associated ledgers exactly once.
- Website and Android app show identical prices, limits and terms from the same config.
- Lucky Bill remains disabled until legal-review status and published rules are recorded.

## 10. Rollout recommendation

- Run a 30-day pilot.
- Limit the first Chai Trial batch to 100.
- Track conversion, visit frequency, average bill, discount per customer, tea redemptions, food cost and contribution after benefits.
- Do not treat membership cash collected as profit; track outstanding benefit liability.
- Owner approval is required before public activation and before online payments are enabled.
