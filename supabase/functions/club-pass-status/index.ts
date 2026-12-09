import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
const hex=(b:Uint8Array)=>Array.from(b).map(x=>x.toString(16).padStart(2,"0")).join("");
const sha256=async(s:string)=>hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))));
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply(405,{error:"method_not_allowed"});
 const url=Deno.env.get("SUPABASE_URL"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!service)return reply(500,{error:"server_configuration_missing"});
 let body:any;try{body=await req.json()}catch{return reply(400,{error:"invalid_json"})}
 const token=String(body.token||"").trim();
 if(!/^[a-f0-9]{64}$/i.test(token))return reply(400,{error:"invalid_pass_token"});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:sub,error}=await admin.from("campaign_subscriptions")
  .select("id,campaign_version_id,status,payment_status,activated_at,expires_at,remaining_entitlement,campaigns(name)")
  .eq("qr_token_hash",await sha256(token)).maybeSingle();
 if(error)return reply(500,{error:"pass_lookup_failed"});
 if(!sub)return reply(404,{ok:false,status:"invalid"});
 const {data:version,error:versionError}=await admin.from("campaign_versions").select("terms").eq("id",sub.campaign_version_id).maybeSingle();
 if(versionError)return reply(500,{error:"pass_terms_lookup_failed"});
 const isFreeItem=version?.terms?.benefit_type==="free_item";
 const active=sub.status==="active"&&sub.payment_status==="verified"&&sub.expires_at&&new Date(sub.expires_at)>new Date();
 return reply(200,{ok:true,status:active?"active":sub.status,paymentStatus:sub.payment_status,
  planName:(sub.campaigns as any)?.name||"Brunchy Club",activatedAt:sub.activated_at,
  expiresAt:sub.expires_at,remaining:isFreeItem?sub.remaining_entitlement:null});
});