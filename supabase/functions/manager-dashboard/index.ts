import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"GET, POST, OPTIONS" };
Deno.serve(async (req:Request) => {
  const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
  if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
  if(req.method!=="GET"&&req.method!=="POST")return reply({error:"method_not_allowed"},405);
  const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!anon||!service)return reply({error:"server_not_configured"},500);
  try{
    const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return reply({error:"authentication_required"},401);
    const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
    const {data:{user},error:userError}=await userClient.auth.getUser();
    if(userError||!user)return reply({error:"invalid_session"},401);
    const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const {data:profile,error:profileError}=await admin.from("staff_profiles").select("role,is_active,display_name").eq("user_id",user.id).maybeSingle();
    if(profileError)throw profileError;
    if(!profile?.is_active||!["owner","manager"].includes(profile.role))return reply({error:"manager_access_required"},403);
    const since=new Date(Date.now()-30*86400000).toISOString();
    const [{data:orders,error},{data:paidOrders,error:paidError}]=await Promise.all([
      admin.from("orders").select("id,client_order_id,customer_name,phone,order_type,fulfillment_type,total_amount,subtotal,tax_amount,discount_amount,status,payment_status,created_at,order_items(id,item_name,unit_price,quantity,line_total,kitchen_status),pos_order_payments(method,amount)").order("created_at",{ascending:false}).limit(200),
      admin.from("orders").select("total_amount").eq("payment_status","paid").gte("created_at",since).limit(10000),
    ]);
    if(error)throw error;
    if(paidError)throw paidError;
    const rows=orders||[];
    const last30=paidOrders||[];
    const total=last30.reduce((sum:number,o:any)=>sum+Number(o.total_amount||0),0);
    return reply({ok:true,profile:{displayName:profile.display_name||user.email,role:profile.role},metrics:{orders30d:last30.length,sales30d:Number(total.toFixed(2)),ordersReturned:rows.length},orders:rows});
  }catch(e){return reply({error:e instanceof Error?e.message:"dashboard_failed"},400);}
});