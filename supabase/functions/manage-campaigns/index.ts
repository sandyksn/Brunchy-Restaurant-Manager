import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: cors });
const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map(x => x.toString(16).padStart(2, "0")).join("");
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply(401, { error: "authentication_required" });
  const url = Deno.env.get("SUPABASE_URL"), anon = Deno.env.get("SUPABASE_ANON_KEY"), service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply(500, { error: "server_configuration_missing" });

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: userData, error: authError } = await userClient.auth.getUser();
  if (authError || !userData.user) return reply(401, { error: "invalid_session" });
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: staff, error: staffError } = await admin.from("staff_profiles").select("role,is_active").eq("user_id", userData.user.id).maybeSingle();
  if (staffError) return reply(500, { error: "staff_lookup_failed" });
  if (!staff?.is_active || !["owner", "manager", "staff"].includes(staff.role)) return reply(403, { error: "staff_permission_denied" });

  let input: Record<string, any>;
  try { input = await req.json(); } catch { return reply(400, { error: "invalid_json" }); }
  const action = String(input.action || "");

  if (action === "set_status") {
    if (staff.role !== "owner") return reply(403, { error: "owner_permission_required" });
    const campaignId = String(input.campaignId || "");
    const nextStatus = String(input.status || "");
    if (!/^[0-9a-f-]{36}$/i.test(campaignId) || !["draft", "active", "paused"].includes(nextStatus)) {
      return reply(400, { error: "invalid_campaign_status_request" });
    }
    const { data: campaign, error: campaignError } = await admin.from("campaigns")
      .select("id,name,campaign_type,status,campaign_versions(id,version,terms,selling_price_paise,valid_days,starts_at)")
      .eq("id", campaignId).maybeSingle();
    if (campaignError || !campaign) return reply(404, { error: "campaign_not_found" });
    const versions = (campaign.campaign_versions || []).sort((a: any,b: any) => b.version-a.version);
    const version = versions[0];
    if (!version) return reply(409, { error: "campaign_version_missing" });
    const terms = version.terms || {};
    if (nextStatus === "active") {
      if (terms.legal_review_required || campaign.campaign_type === "monthly_prize_draw") {
        return reply(409, { error: "legal_review_required_before_activation" });
      }
      if (Number(version.selling_price_paise || 0) > 0 &&
          (!Deno.env.get("RAZORPAY_KEY_ID") || !Deno.env.get("RAZORPAY_KEY_SECRET") || !Deno.env.get("RAZORPAY_WEBHOOK_SECRET"))) {
        return reply(503, { error: "razorpay_secrets_not_configured" });
      }
      if (terms.benefit_type === "membership_discount") {
        const valid = Number(terms.discount_percent) > 0 &&
          Number(terms.minimum_eligible_bill_paise) > 0 &&
          Number(terms.maximum_per_bill_paise) > 0 &&
          Number(terms.maximum_per_benefit_cycle_paise) > 0;
        if (!valid) return reply(409, { error: "membership_terms_incomplete" });
      }
      if (terms.benefit_type === "free_item") {
        const { count, error: eligibleError } = await admin.from("campaign_eligible_items")
          .select("id", { count: "exact", head: true }).eq("campaign_version_id", version.id);
        if (eligibleError || !count) return reply(409, { error: "eligible_items_not_configured" });
      }
    }
    const { error: updateError } = await admin.from("campaigns")
      .update({ status: nextStatus, updated_at: new Date().toISOString() }).eq("id", campaignId);
    if (updateError) return reply(500, { error: "campaign_status_update_failed" });
    if (nextStatus === "active" && !version.starts_at) {
      const { error: versionError } = await admin.from("campaign_versions")
        .update({ starts_at: new Date().toISOString() }).eq("id", version.id);
      if (versionError) return reply(500, { error: "campaign_start_time_update_failed" });
    }
    await admin.from("campaign_audit_logs").insert({
      campaign_id: campaignId, actor_user_id: userData.user.id,
      action: "campaign_status_changed",
      details: { from: campaign.status, to: nextStatus, version: version.version }
    });
    return reply(200, { ok: true, campaignId, status: nextStatus });
  }


  if (action === "sync_menu") {
    if (staff.role !== "owner" && staff.role !== "manager") return reply(403, { error: "manager_permission_required" });
    if (!Array.isArray(input.items) || input.items.length > 1000) return reply(400, { error: "invalid_menu_payload" });
    const synced = [];
    for (const item of input.items) {
      const name = String(item.name || "").trim().slice(0, 160), category = String(item.category || "").trim().slice(0, 80);
      const price = Number(item.price);
      if (!name || !category || !Number.isFinite(price) || price <= 0) continue;
      const { data: existing, error: findError } = await admin.from("menu_items").select("id").eq("name", name).eq("category", category).limit(1).maybeSingle();
      if (findError) return reply(500, { error: "menu_lookup_failed" });
      if (existing) {
        const { error } = await admin.from("menu_items").update({ price: Math.round(price * 100) / 100, is_available: item.available !== 0 }).eq("id", existing.id);
        if (error) return reply(500, { error: "menu_update_failed" });
        synced.push({ localId: item.id, remoteId: existing.id, name, category });
      } else {
        const { data, error } = await admin.from("menu_items").insert({ name, category, price: Math.round(price * 100) / 100, is_available: item.available !== 0 }).select("id").single();
        if (error) return reply(500, { error: "menu_insert_failed" });
        synced.push({ localId: item.id, remoteId: data.id, name, category });
      }
    }
    return reply(200, { ok: true, synced });
  }

  if (action === "list") {
    const campaignQuery = admin.from("campaigns")
      .select("id,name,status,campaign_versions(id,version,terms,selling_price_paise,valid_days,created_at)")
      .order("created_at", { ascending: false });
    if (staff.role === "staff") campaignQuery.eq("status", "active");
    const { data: campaigns, error: cError } = await campaignQuery;
    if (cError) return reply(500, { error: "campaign_list_failed" });
    let subs: any[] = [];
    if (staff.role !== "staff") {
      const { data, error: sError } = await admin.from("campaign_subscriptions")
        .select("id,campaign_id,customer_name,customer_phone,status,payment_status,remaining_entitlement,expires_at,created_at")
        .order("created_at", { ascending: false }).limit(500);
      if (sError) return reply(500, { error: "subscription_list_failed" });
      subs = data || [];
    }
    const mappedCampaigns = (campaigns || []).map((c: any) => {
      const v = (c.campaign_versions || []).sort((a: any,b: any) => b.version-a.version)[0];
      const terms = v?.terms || {};
      return { id: c.id, name: c.name, status: c.status, active: c.status === "active", price_paise: v?.selling_price_paise ?? 0,
        interval_hours: Number(terms.interval_hours || 3), daily_limit: Number(terms.daily_limit || 1),
        total_limit: Number(terms.total_limit || 1), duration_days: v?.valid_days || 30, eligible_category: terms.eligible_category || null };
    });
    const nameMap = new Map(mappedCampaigns.map((c: any) => [c.id,c.name]));
    const mappedSubs = (subs || []).map((s: any) => ({ id:s.id, campaign_id:s.campaign_id, campaign_name:nameMap.get(s.campaign_id) || "Campaign",
      customer_name:s.customer_name, customer_phone:s.customer_phone, status:s.status, payment_status:s.payment_status,
      remaining:s.remaining_entitlement, expires_at:s.expires_at, active:s.status === "active" }));
    return reply(200, { ok: true, campaigns: mappedCampaigns, subscriptions: mappedSubs });
  }

  if (action === "create_campaign") {
    if (staff.role !== "owner" && staff.role !== "manager") return reply(403, { error: "manager_permission_required" });
    const name = String(input.name || "").trim(), itemName = String(input.itemName || "").trim();
    const pricePaise = Number(input.pricePaise), intervalHours = Number(input.intervalHours), dailyLimit = Number(input.dailyLimit), totalLimit = Number(input.totalLimit), durationDays = Number(input.durationDays);
    if (name.length < 2 || name.length > 120 || !Number.isInteger(pricePaise) || pricePaise < 0 ||
        !Number.isInteger(intervalHours) || intervalHours < 1 || intervalHours > 24 ||
        !Number.isInteger(dailyLimit) || dailyLimit < 1 || !Number.isInteger(totalLimit) || totalLimit < 1 ||
        !Number.isInteger(durationDays) || durationDays < 1 || durationDays > 3660) return reply(400, { error: "invalid_campaign_terms" });
    const { data: items, error: itemError } = await admin.from("menu_items").select("id,name,category").eq("name", itemName).eq("is_available", true);
    if (itemError) return reply(500, { error: "eligible_items_lookup_failed" });
    if (!items?.length) return reply(400, { error: "eligible_menu_item_not_found_after_sync" });
    const category = items[0].category;
    const { data: campaign, error: cError } = await admin.from("campaigns").insert({
      name, description: String(input.description || "").slice(0, 500), campaign_type: "subscription", status: "draft", created_by: userData.user.id
    }).select("id").single();
    if (cError) return reply(500, { error: "campaign_create_failed" });
    const terms = { interval_hours: intervalHours, daily_limit: dailyLimit, total_limit: totalLimit, eligible_category: category, eligible_item_name: itemName, benefit_type: "free_item" };
    const { data: version, error: vError } = await admin.from("campaign_versions").insert({
      campaign_id: campaign.id, version: 1, terms, selling_price_paise: pricePaise, valid_days: durationDays, starts_at: new Date().toISOString(), created_by: userData.user.id
    }).select("id").single();
    if (vError) return reply(500, { error: "campaign_version_create_failed", campaignId: campaign.id });
    const eligible = items.map((item: any) => ({ campaign_version_id: version.id, menu_item_id: item.id, item_name_snapshot: item.name, benefit_type: "free_item", benefit_value: 0, max_quantity: 1 }));
    const { error: eligibleError } = await admin.from("campaign_eligible_items").insert(eligible);
    if (eligibleError) return reply(500, { error: "eligible_items_create_failed", campaignId: campaign.id });
    const { error: activateError } = await admin.from("campaigns").update({ status: "active", updated_at: new Date().toISOString() }).eq("id", campaign.id);
    if (activateError) return reply(500, { error: "campaign_activation_failed", campaignId: campaign.id });
    await admin.from("campaign_audit_logs").insert({ campaign_id: campaign.id, actor_user_id: userData.user.id, action: "campaign_created", details: { version: 1, eligible_items: eligible.length } });
    return reply(200, { ok: true, campaignId: campaign.id, versionId: version.id, eligibleItems: eligible.length });
  }

  if (action === "issue_subscription") {
    if (staff.role !== "owner" && staff.role !== "manager") return reply(403, { error: "manager_permission_required" });
    const termsAccepted = input.termsAccepted === true;
    const termsVersion = String(input.termsVersion || "");
    if (!termsAccepted || termsVersion !== "1.0") return reply(400, { error: "terms_acceptance_required" });
    const campaignId = String(input.campaignId || ""), customerName = String(input.customerName || "").trim(), phone = String(input.customerPhone || "").replace(/\D/g, "");
    if (!/^[0-9a-f-]{36}$/i.test(campaignId) || customerName.length < 2 || customerName.length > 120 || !/^\d{10}$/.test(phone)) return reply(400, { error: "invalid_subscription_details" });
    const { data: campaign, error: cError } = await admin.from("campaigns").select("id,status,campaign_versions(id,version,terms,selling_price_paise,valid_days)").eq("id", campaignId).maybeSingle();
    if (cError || !campaign || campaign.status !== "active") return reply(404, { error: "active_campaign_not_found" });
    const version = (campaign.campaign_versions || []).sort((a: any,b: any) => b.version-a.version)[0];
    if (!version) return reply(409, { error: "campaign_version_missing" });
    const terms = version.terms || {};
    if (terms.one_per_customer === true) {
      const { count, error: priorError } = await admin.from("campaign_subscriptions")
        .select("id", { count: "exact", head: true })
        .eq("campaign_id", campaign.id).eq("customer_phone", phone);
      if (priorError) return reply(500, { error: "customer_trial_limit_check_failed" });
      if ((count || 0) > 0) return reply(409, { error: "customer_already_used_trial" });
    }
    if (Number.isInteger(Number(terms.initial_issue_limit)) && Number(terms.initial_issue_limit) > 0) {
      const { count, error: limitError } = await admin.from("campaign_subscriptions")
        .select("id", { count: "exact", head: true }).eq("campaign_id", campaign.id);
      if (limitError) return reply(500, { error: "campaign_issue_limit_check_failed" });
      if ((count || 0) >= Number(terms.initial_issue_limit)) return reply(409, { error: "campaign_issue_limit_reached" });
    }
    const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
    const token = Array.from(tokenBytes).map(x => x.toString(16).padStart(2,"0")).join("");
    const tokenHash = await sha256(token);
    const now = new Date(), expiry = new Date(now.getTime() + Number(version.valid_days || 30) * 86400000);
    const { data: subscription, error: sError } = await admin.from("campaign_subscriptions").insert({
      campaign_id: campaign.id, campaign_version_id: version.id, customer_name: customerName, customer_phone: phone,
      customer_email: String(input.customerEmail || "").trim().slice(0, 254) || null,
      amount_paid_paise: Number(version.selling_price_paise || 0), payment_status: "pending", status: "pending_payment",
      activated_at: null, expires_at: expiry.toISOString(), qr_token_hash: tokenHash,
      terms_version: termsVersion, terms_accepted_at: now.toISOString(),
      marketing_consent: input.marketingConsent === true,
      marketing_consent_at: input.marketingConsent === true ? now.toISOString() : null,
      total_redemptions_limit: Number(terms.total_limit || 1), daily_redemptions_limit: Number(terms.daily_limit || 1),
      redemption_interval_minutes: Number(terms.interval_hours || 3) * 60, remaining_entitlement: Number(terms.total_limit || 1),
      created_by: userData.user.id
    }).select("id").single();
    if (sError) return reply(500, { error: "subscription_create_failed" });
    await admin.from("campaign_audit_logs").insert({ campaign_id: campaign.id, subscription_id: subscription.id, actor_user_id: userData.user.id, action: "subscription_issued_pending_payment", details: { customerName, paymentStatus: "pending" } });
    return reply(200, { ok: true, subscriptionId: subscription.id, token, paymentStatus: "pending", expiresAt: expiry.toISOString(), remaining: Number(terms.total_limit || 1) });
  }

  if (action === "redeem") {
    const token = String(input.qrToken || "").trim(), itemName = String(input.itemName || "").trim(), category = String(input.category || "").trim();
    const quantity = Number(input.quantity || 1);
    if (token.length < 32 || token.length > 256 || !itemName || itemName.length > 160 || !category || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return reply(400, { error: "invalid_redemption_request" });
    const { data: item, error: itemError } = await admin.from("menu_items").select("id").eq("name", itemName).eq("category", category).eq("is_available", true).limit(1).maybeSingle();
    if (itemError || !item) return reply(404, { error: "menu_item_not_synced" });
    const tokenHash = await sha256(token);
    const { data: subscription, error: lookupError } = await admin.from("campaign_subscriptions").select("id").eq("qr_token_hash", tokenHash).maybeSingle();
    if (lookupError || !subscription) return reply(404, { accepted: false, reason: "pass_not_found_or_invalid" });
    const requestId = String(input.requestId || crypto.randomUUID());
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) return reply(400, { error: "invalid_request_id" });
    const { data, error } = await admin.rpc("redeem_subscription", {
      p_subscription_id: subscription.id, p_request_id: requestId, p_menu_item_id: item.id,
      p_item_name: itemName, p_quantity: quantity, p_order_reference: input.orderReference || null, p_employee_user_id: userData.user.id
    });
    if (error) return reply(500, { error: "redemption_validation_failed" });
    const result = data as Record<string, unknown>;
    await admin.from("redemption_attempts").insert({
      subscription_id: subscription.id, token_hash: tokenHash, request_id: requestId, employee_user_id: userData.user.id,
      accepted: result.accepted === true, reason: typeof result.reason === "string" ? result.reason : null,
      next_eligible_at: typeof result.next_eligible_at === "string" ? result.next_eligible_at : null,
      metadata: { itemName, category, quantity }
    });
    return reply(result.accepted === true ? 200 : 409, result);
  }

  return reply(400, { error: "unknown_action" });
});
