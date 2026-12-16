import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const hex = (bytes: Uint8Array) => [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
async function sha256(value: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}
function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return json({ error: "server_not_configured" }, 500);
  const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  async function staff() {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) throw new Error("authentication_required");
    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error } = await userClient.auth.getUser();
    if (error || !user) throw new Error("invalid_session");
    const { data: profile, error: profileError } = await admin.from("staff_profiles")
      .select("role,is_active").eq("user_id", user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile?.is_active || !["owner", "manager", "staff"].includes(profile.role)) {
      throw new Error("active_staff_profile_required");
    }
    return user;
  }


  async function sendOrderPush(order: { id: string; token_number?: string | null; order_source?: string }) {
    try {
      const { data: devices, error } = await admin.from("staff_push_tokens")
        .select("expo_push_token").eq("is_active", true);
      if (error) throw error;
      const messages = (devices || []).map((device) => ({
        to: device.expo_push_token,
        sound: "default",
        channelId: "brunchy-orders",
        priority: "high",
        title: "Brunchy Restaurant · नया ऑर्डर",
        body: `नया ${order.order_source === "qr_table" ? "QR" : "Website"} ऑर्डर आया है। कृपया KOT चेक करें।`,
        data: { orderId: order.id, tokenNumber: order.token_number || null, type: "new_order" },
      }));
      for (let i = 0; i < messages.length; i += 100) {
        const batch = messages.slice(i, i + 100);
        const response = await fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify(batch),
        });
        if (!response.ok) {
          console.error("Expo push request failed", response.status, await response.text());
          continue;
        }
        const result = await response.json();
        const tickets = Array.isArray(result?.data) ? result.data : [];
        for (let index = 0; index < tickets.length; index++) {
          const ticket = tickets[index];
          if (ticket?.status === "error") {
            console.error("Expo push ticket failed", ticket.message, ticket.details || {});
            if (ticket.details?.error === "DeviceNotRegistered" && batch[index]?.to) {
              const { error: disableError } = await admin.from("staff_push_tokens")
                .update({ is_active: false, updated_at: new Date().toISOString() })
                .eq("expo_push_token", batch[index].to);
              if (disableError) console.error("Could not deactivate invalid push token", disableError);
            }
          }
        }
      }
    } catch (error) {
      console.error("Order push delivery failed", error);
    }
  }

  async function validTable(table: string, token: string) {
    if (!table || !token || token.length < 32 || token.length > 160) return false;
    const hash = await sha256(token);
    const { data, error } = await admin.from("qr_table_tokens").select("id,table_number")
      .eq("table_number", table).eq("token_hash", hash).eq("is_active", true).maybeSingle();
    if (error) throw error;
    return data;
  }

  try {
    if (req.method === "GET") {
      const urlObj = new URL(req.url);
      const action = urlObj.searchParams.get("action") || "catalog";
      if (action !== "catalog") return json({ error: "unsupported_action" }, 400);
      const table = cleanText(urlObj.searchParams.get("table"), 20);
      const token = urlObj.searchParams.get("token") || "";
      const tableRow = await validTable(table, token);
      if (!tableRow) return json({ error: "invalid_or_expired_table_qr" }, 403);
      const [items, settings] = await Promise.all([
        admin.from("menu_items").select("id,name,category,description,price")
          .eq("is_available", true).order("category").order("name"),
        admin.from("pos_settings").select("restaurant_name,tax_rate,tax_inclusive").eq("id", 1).maybeSingle(),
      ]);
      if (items.error) throw items.error;
      if (settings.error) throw settings.error;
      return json({
        ok: true, tableNumber: table,
        restaurantName: settings.data?.restaurant_name || "Brunchy Restaurant",
        taxRate: Number(settings.data?.tax_rate || 0),
        taxInclusive: !!settings.data?.tax_inclusive,
        items: items.data || [],
      });
    }

    if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
    const body = await req.json();
    const action = cleanText(body?.action, 30);


    if (action === "register_push_token") {
      const user = await staff();
      const token = cleanText(body?.expoPushToken, 200);
      if (!/^ExponentPushToken\[[A-Za-z0-9+\/=._-]+\]$/.test(token)) {
        return json({ error: "invalid_expo_push_token" }, 400);
      }
      const platform = cleanText(body?.platform, 20);
      if (platform && !["android", "ios"].includes(platform)) return json({ error: "invalid_platform" }, 400);
      const { error } = await admin.from("staff_push_tokens").upsert({
        user_id: user.id, expo_push_token: token, platform: platform || "android",
        device_id: cleanText(body?.deviceId, 100) || null, is_active: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: "expo_push_token" });
      if (error) throw error;
      return json({ ok: true, registered: true });
    }

    if (action === "acknowledge_order") {
      const user = await staff();
      const orderId = cleanText(body?.orderId, 64);
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidPattern.test(orderId)) return json({ error: "invalid_order_id" }, 400);
      const { data: order, error: orderError } = await admin.from("orders")
        .select("id").eq("id", orderId).in("order_source", ["qr_table", "website"]).maybeSingle();
      if (orderError) throw orderError;
      if (!order) return json({ error: "order_not_found" }, 404);
      const { error: ackError } = await admin.from("order_acknowledgements").upsert({
        order_id: orderId, acknowledged_by: user.id, acknowledged_at: new Date().toISOString(),
      }, { onConflict: "order_id", ignoreDuplicates: true });
      if (ackError) throw ackError;
      const { data: acknowledgement, error: readError } = await admin.from("order_acknowledgements")
        .select("order_id,acknowledged_by,acknowledged_at").eq("order_id", orderId).single();
      if (readError) throw readError;
      return json({ ok: true, acknowledgement });
    }

    if (action === "create_table_qr") {
      const user = await staff();
      const profile = await admin.from("staff_profiles").select("role").eq("user_id", user.id).single();
      if (profile.data?.role === "staff") return json({ error: "owner_or_manager_required" }, 403);
      const table = cleanText(body?.tableNumber, 20);
      if (!table) return json({ error: "table_number_required" }, 400);
      const random = new Uint8Array(32);
      crypto.getRandomValues(random);
      const token = hex(random);
      const { error } = await admin.from("qr_table_tokens").upsert({
        table_number: table, token_hash: await sha256(token), is_active: true,
        created_by: user.id, updated_at: new Date().toISOString(),
      }, { onConflict: "table_number" });
      if (error) throw error;
      const base = "https://sandyksn.github.io/Brunchy-Restaurant-Manager/order.html";
      return json({ ok: true, tableNumber: table, token, url: base + "?table=" + encodeURIComponent(table) + "&token=" + token });
    }

    if (action === "revoke_table_qr") {
      const user = await staff();
      const profile = await admin.from("staff_profiles").select("role").eq("user_id", user.id).single();
      if (profile.data?.role === "staff") return json({ error: "owner_or_manager_required" }, 403);
      const table = cleanText(body?.tableNumber, 20);
      if (!table) return json({ error: "table_number_required" }, 400);
      const { data, error } = await admin.from("qr_table_tokens")
        .update({ is_active: false, updated_at: new Date().toISOString() })
        .eq("table_number", table).eq("is_active", true)
        .select("table_number").maybeSingle();
      if (error) throw error;
      if (!data) return json({ error: "active_table_qr_not_found" }, 404);
      return json({ ok: true, tableNumber: table, revoked: true });
    }

    if (action === "staff_list") {
      await staff();
      const { data: orders, error } = await admin.from("orders")
        .select("id,customer_name,phone,table_number,customer_address,total_amount,subtotal,tax_amount,order_type,fulfillment_type,order_source,status,payment_status,created_at,notes,token_number")
        .in("order_source", ["qr_table", "website"]).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      const ids = (orders || []).map((o) => o.id);
      let lines: any[] = [];
      if (ids.length) {
        const result = await admin.from("order_items")
          .select("id,order_id,item_name,unit_price,quantity,line_total")
          .in("order_id", ids).order("id");
        if (result.error) throw result.error;
        lines = result.data || [];
      }
      const acknowledgements = ids.length ? await admin.from("order_acknowledgements")
        .select("order_id,acknowledged_by,acknowledged_at").in("order_id", ids) : { data: [], error: null };
      if (acknowledgements.error) throw acknowledgements.error;
      const ackByOrder = new Map((acknowledgements.data || []).map((a) => [a.order_id, a]));
      return json({ ok: true, orders: (orders || []).map((o) => ({
        ...o, items: lines.filter((x) => x.order_id === o.id),
        acknowledgement: ackByOrder.get(o.id) || null,
      })) });
    }

    if (action === "staff_update") {
      await staff();
      const orderId = cleanText(body?.orderId, 64);
      const status = cleanText(body?.status, 20);
      const allowed = ["confirmed", "preparing", "ready", "completed", "cancelled"];
      if (!orderId || !allowed.includes(status)) return json({ error: "invalid_order_update" }, 400);
      const { data, error } = await admin.from("orders").update({ status }).eq("id", orderId)
        .in("order_source", ["qr_table", "website"]).select("id,status,order_source").single();
      if (error) throw error;
      const kitchenStatus = status === "preparing" ? "preparing" : status === "ready" ? "ready" : status === "completed" ? "served" : "queued";
      // Kitchen progress is managed by the app KOT workflow; do not write a column
      // that is not part of the deployed order_items schema.
      return json({ ok: true, order: data });
    }


    if (action === "submit_website_order") {
      const clientOrderId = cleanText(body?.clientOrderId, 64);
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidPattern.test(clientOrderId)) return json({ error: "valid_client_order_id_required" }, 400);
      const { data: existing, error: existingError } = await admin.from("orders")
        .select("id,token_number,total_amount,status").eq("client_order_id", clientOrderId).maybeSingle();
      if (existingError) throw existingError;
      if (existing) return json({ ok: true, duplicate: true, order: existing });
      const customerName = cleanText(body?.customerName, 80);
      const phone = cleanText(body?.phone, 15).replace(/[^0-9+]/g, "");
      const rawType = cleanText(body?.orderType, 30).toLowerCase();
      const typeMap: Record<string,string> = {
        "dine-in":"dine_in", "takeaway":"takeaway", "home delivery":"delivery", "pickup":"pickup"
      };
      const orderType = typeMap[rawType];
      const address = cleanText(body?.address, 300);
      if (!customerName || !/^[6-9][0-9]{9}$/.test(phone)) return json({ error: "valid_customer_name_and_indian_mobile_required" }, 400);
      if (!orderType) return json({ error: "invalid_order_type" }, 400);
      if (orderType === "delivery" && address.length < 8) return json({ error: "delivery_address_required" }, 400);
      if (orderType === "dine_in" && !address) return json({ error: "table_number_required_for_dine_in" }, 400);
      if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 40) return json({ error: "cart_must_contain_1_to_40_lines" }, 400);
      // Only active rows may participate in website ordering. Legacy duplicate
      // rows can share a name while an older copy is unavailable. Previously,
      // the inactive copy could overwrite the active row in the name map.
      const { data: catalog, error: catalogError } = await admin.from("menu_items")
        .select("id,name,price,is_available,updated_at")
        .eq("is_available", true)
        .order("updated_at", { ascending: false });
      if (catalogError) throw catalogError;
      const normalize = (v: string) => v.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const byName = new Map<string, any>();
      for (const row of catalog || []) {
        const key = normalize(row.name);
        if (!byName.has(key)) byName.set(key, row);
      }
      const lines: any[] = [];
      for (const raw of body.items) {
        const name = cleanText(raw?.name, 100);
        const variant = cleanText(raw?.variant, 20);
        const quantity = Number(raw?.quantity);
        if (!name || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) return json({ error: "invalid_cart_line" }, 400);
        const aliases: Record<string, string[]> = {
        "veg chowmein": ["Noodles"],
        "cold drink": ["Cold Drinks"],
        "veg crispy fried momos": ["Veg Fried Momos"],
        "chicken crispy fried momos": ["Chicken Fried Momos"],
        "paneer crispy fried momos": ["Paneer Fried Momos"],
      };
      const bases = aliases[normalize(name)] || [name];
      const candidates = variant && variant !== "Combo"
        ? [...bases.map((base) => base + " " + variant), ...bases]
        : bases;
        let item: any = null;
        for (const candidate of candidates) { item = byName.get(normalize(candidate)); if (item) break; }
        if (!item || !item.is_available) return json({ error: "menu_item_unavailable: " + name + (variant ? " " + variant : "") }, 409);
        const unitPrice = Number(item.price);
        lines.push({ menu_item_id: item.id, item_name: item.name, unit_price: unitPrice, quantity, line_total: Math.round(unitPrice * quantity * 100) / 100 });
      }
      const subtotal = Math.round(lines.reduce((sum, x) => sum + x.line_total, 0) * 100) / 100;
      const { data: settings, error: settingsError } = await admin.from("pos_settings")
        .select("tax_rate,tax_inclusive").eq("id", 1).maybeSingle();
      if (settingsError) throw settingsError;
      const rate = Math.max(0, Number(settings?.tax_rate || 0));
      const tax = settings?.tax_inclusive ? 0 : Math.round(subtotal * rate) / 100;
      const total = Math.round((subtotal + tax) * 100) / 100;
      const notes = cleanText(body?.notes, 500);
      const tableNumber = orderType === "dine_in" ? address : null;
      const customerAddress = orderType === "delivery" ? address : null;
      const { data: order, error: orderError } = await admin.from("orders").insert({
        customer_name: customerName, phone, order_type: orderType, fulfillment_type: orderType,
        table_number: tableNumber, customer_address: customerAddress, subtotal, tax_amount: tax,
        discount_amount: 0, total_amount: total, status: "received", payment_status: "pending",
        notes, client_order_id: clientOrderId, order_source: "website",
      }).select("id,token_number,total_amount,status,created_at").single();
      if (orderError) {
        if (orderError.code === "23505") {
          const retry = await admin.from("orders").select("id,token_number,total_amount,status").eq("client_order_id", clientOrderId).single();
          if (!retry.error) return json({ ok: true, duplicate: true, order: retry.data });
        }
        throw orderError;
      }
      const { error: linesError } = await admin.from("order_items").insert(lines.map((x) => ({ ...x, order_id: order.id })));
      if (linesError) { await admin.from("orders").delete().eq("id", order.id); throw linesError; }
      await sendOrderPush({ id: order.id, token_number: order.token_number, order_source: "website" });
      return json({ ok: true, order, message: "Website order received by Brunchy Restaurant." }, 201);
    }

    if (action === "submit_order") {
      const table = cleanText(body?.tableNumber, 20);
      const token = cleanText(body?.token, 160);
      const tableRow = await validTable(table, token);
      if (!tableRow) return json({ error: "invalid_or_expired_table_qr" }, 403);
      const clientOrderId = cleanText(body?.clientOrderId, 64);
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      if (!uuidPattern.test(clientOrderId)) return json({ error: "valid_client_order_id_required" }, 400);
      const { data: existing, error: existingError } = await admin.from("orders")
        .select("id,token_number,total_amount,status").eq("client_order_id", clientOrderId).maybeSingle();
      if (existingError) throw existingError;
      if (existing) return json({ ok: true, duplicate: true, order: existing });

      if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 30) {
        return json({ error: "cart_must_contain_1_to_30_lines" }, 400);
      }
      const quantities = new Map<string, number>();
      for (const line of body.items) {
        const id = cleanText(line?.menuItemId, 64);
        const qty = Number(line?.quantity);
        if (!uuidPattern.test(id) || !Number.isInteger(qty) || qty < 1 || qty > 20) {
          return json({ error: "invalid_cart_line" }, 400);
        }
        quantities.set(id, (quantities.get(id) || 0) + qty);
      }
      const ids = [...quantities.keys()];
      const { data: menu, error: menuError } = await admin.from("menu_items")
        .select("id,name,price,is_available").in("id", ids);
      if (menuError) throw menuError;
      if (!menu || menu.length !== ids.length || menu.some((m) => !m.is_available)) {
        return json({ error: "one_or_more_items_unavailable" }, 409);
      }
      const menuById = new Map(menu.map((m) => [m.id, m]));
      const lines = ids.map((id) => {
        const item = menuById.get(id)!;
        const quantity = quantities.get(id)!;
        const unitPrice = Number(item.price);
        return { menu_item_id: id, item_name: item.name, unit_price: unitPrice, quantity, line_total: Math.round(unitPrice * quantity * 100) / 100 };
      });
      const subtotal = Math.round(lines.reduce((sum, x) => sum + x.line_total, 0) * 100) / 100;
      const { data: settings, error: settingsError } = await admin.from("pos_settings")
        .select("tax_rate,tax_inclusive").eq("id", 1).maybeSingle();
      if (settingsError) throw settingsError;
      const rate = Math.max(0, Number(settings?.tax_rate || 0));
      const tax = settings?.tax_inclusive ? 0 : Math.round(subtotal * rate) / 100;
      const total = Math.round((subtotal + tax) * 100) / 100;
      const customerName = cleanText(body?.customerName, 80) || "Table " + table + " Guest";
      const phone = cleanText(body?.phone, 15);
      const notes = cleanText(body?.notes, 500);
      const { data: order, error: orderError } = await admin.from("orders").insert({
        customer_name: customerName, phone, order_type: "dine_in", fulfillment_type: "dine_in",
        table_number: table, subtotal, tax_amount: tax, discount_amount: 0, total_amount: total,
        status: "received", payment_status: "pending", notes, client_order_id: clientOrderId,
        order_source: "qr_table",
      }).select("id,token_number,total_amount,status,created_at").single();
      if (orderError) {
        if (orderError.code === "23505") {
          const retry = await admin.from("orders").select("id,token_number,total_amount,status")
            .eq("client_order_id", clientOrderId).single();
          if (!retry.error) return json({ ok: true, duplicate: true, order: retry.data });
        }
        throw orderError;
      }
      const { error: linesError } = await admin.from("order_items").insert(lines.map((x) => ({ ...x, order_id: order.id })));
      if (linesError) {
        await admin.from("orders").delete().eq("id", order.id);
        throw linesError;
      }
      await sendOrderPush({ id: order.id, token_number: order.token_number, order_source: "qr_table" });
      return json({ ok: true, order: { ...order, table_number: table }, message: "Order sent to Brunchy kitchen." }, 201);
    }
    return json({ error: "unknown_action" }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "request_failed";
    const status = message.includes("authentication") || message.includes("session") ? 401 :
      message.includes("staff_profile") || message.includes("owner_or_manager") ? 403 : 400;
    return json({ error: message }, status);
  }
});