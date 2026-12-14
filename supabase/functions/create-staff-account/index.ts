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
const validUsername = (value: string) => /^[a-z0-9][a-z0-9._-]{2,39}$/.test(value);
const validPin = (value: string) => /^\d{6,12}$/.test(value);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return reply(401, { error: "authentication_required" });

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply(500, { error: "server_configuration_missing" });

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await userClient.auth.getUser();
  if (authError || !authData.user) return reply(401, { error: "invalid_session" });

  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return reply(400, { error: "invalid_json" }); }

  if (input.action === "self") {
    const { data: profile, error } = await admin.from("staff_profiles")
      .select("username,display_name,role,app_role,is_active")
      .eq("user_id", authData.user.id).maybeSingle();
    if (error) return reply(500, { error: "staff_profile_lookup_failed" });
    if (!profile || profile.is_active !== true) return reply(403, { error: "staff_account_inactive" });
    return reply(200, { ok: true, staff: profile });
  }

  const { data: owner, error: ownerError } = await admin.from("staff_profiles")
    .select("role,is_active").eq("user_id", authData.user.id).maybeSingle();
  if (ownerError) return reply(500, { error: "owner_lookup_failed" });
  if (owner?.role !== "owner" || owner.is_active !== true) return reply(403, { error: "owner_permission_required" });

   let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return reply(400, { error: "invalid_json" }); }

  if (input.action === "list") {
    const { data, error } = await admin.from("staff_profiles")
      .select("user_id,username,display_name,role,app_role,is_active,created_at")
      .order("created_at", { ascending: true });
    if (error) return reply(500, { error: "staff_list_failed" });
    return reply(200, { ok: true, staff: data || [] });
  }

  if (input.action === "set_active") {
    const username = String(input.username || "").trim().toLowerCase();
    const active = input.active === true;
    if (!validUsername(username) || username === "owner") return reply(400, { error: "invalid_staff_username" });
    const { data: profile, error } = await admin.from("staff_profiles")
      .select("user_id").eq("username", username).maybeSingle();
    if (error) return reply(500, { error: "staff_lookup_failed" });
    if (!profile) return reply(404, { error: "staff_not_found" });
    const { error: updateError } = await admin.from("staff_profiles")
      .update({ is_active: active }).eq("user_id", profile.user_id);
    if (updateError) return reply(500, { error: "staff_status_update_failed" });
    if (!active) {
      const { error: revokeError } = await admin.from("staff_push_tokens")
        .update({ is_active: false }).eq("user_id", profile.user_id);
      if (revokeError) return reply(500, { error: "staff_token_revoke_failed" });
    }
    return reply(200, { ok: true, username, active });
  }

  const displayName = String(input.displayName || "").trim();
  const username = String(input.username || "").trim().toLowerCase();
  const pin = String(input.pin || "");
  const appRole = String(input.appRole || "");
  const role = appRole === "manager" ? "manager" : "staff";
  if (displayName.length < 2 || displayName.length > 100 || !validUsername(username) ||
      !validPin(pin) || !["manager", "cashier", "waiter", "kitchen"].includes(appRole)) {
    return reply(400, { error: "invalid_staff_details" });
  }

  const { data: existing, error: existingError } = await admin.from("staff_profiles")
    .select("user_id").eq("username", username).maybeSingle();
  if (existingError) return reply(500, { error: "staff_lookup_failed" });
  if (existing) return reply(409, { error: "username_already_exists" });

  // Reserved .invalid address is an internal Supabase Auth identifier only; no email is sent or shown.
  const email = username + "@staff.brunchy.invalid";
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password: pin,
    email_confirm: true,
    user_metadata: { display_name: displayName, account_kind: "brunchy_staff", app_role: appRole },
  });
  if (createError || !created.user) {
    const message = String(createError?.message || "");
    if (/already|registered|exists/i.test(message)) return reply(409, { error: "username_already_exists" });
    return reply(400, { error: "staff_auth_account_creation_failed", detail: message });
  }

  const { error: profileError } = await admin.from("staff_profiles").insert({
    user_id: created.user.id, username, display_name: displayName, role, app_role: appRole, is_active: true,
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return reply(500, { error: "staff_profile_creation_failed" });
  }
  return reply(200, { ok: true, username, display_name: displayName, app_role: appRole });
});
