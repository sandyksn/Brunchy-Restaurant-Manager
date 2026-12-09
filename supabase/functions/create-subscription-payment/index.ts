import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors = { "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS", "Content-Type":"application/json" };
const reply=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply(405,{error:"method_not_allowed"});
 const auth=req.headers.get("Authorization");
 if(!auth?.startsWith("Bearer "))return reply(401,{error:"authentication_required"});
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const keyId=Deno.env.get("RAZORPAY_KEY_ID"),keySecret=Deno.env.get("RAZORPAY_KEY_SECRET");
 if(!url||!anon||!service)return reply(500,{error:"server_configuration_missing"});
 if(!keyId||!keySecret||!Deno.env.get("RAZORPAY_WEBHOOK_SECRET"))return reply(503,{error:"razorpay_secrets_not_configured"});
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:userData,error:authError}=await userClient.auth.getUser();
 if(authError||!userData.user)return reply(401,{error:"invalid_session"});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:staff,error:staffError}=await admin.from("staff_profiles").select("role,is_active").eq("user_id",userData.user.id).maybeSingle();
 if(staffError)return reply(500,{error:"staff_lookup_failed"});
 if(!staff?.is_active||!["owner","manager"].includes(staff.role))return reply(403,{error:"payment_link_permission_denied"});
 let body:any;try{body=await req.json()}catch{return reply(400,{error:"invalid_json"})}
 const subscriptionId=String(body.subscriptionId||"");
 if(!/^[0-9a-f-]{36}$/i.test(subscriptionId))return reply(400,{error:"invalid_subscription_id"});
 const {data:sub,error:subError}=await admin.from("campaign_subscriptions").select("id,campaign_id,campaign_version_id,customer_name,customer_phone,customer_email,amount_paid_paise,payment_status,status,payment_reference").eq("id",subscriptionId).maybeSingle();
 if(subError||!sub)return reply(404,{error:"subscription_not_found"});
 if(sub.payment_status==="verified"||sub.status==="active")return reply(409,{error:"subscription_already_paid"});
 const amount=Number(sub.amount_paid_paise);
 if(!Number.isInteger(amount)||amount<100)return reply(400,{error:"invalid_subscription_amount"});
 if(sub.payment_reference){
   const existingResponse=await fetch("https://api.razorpay.com/v1/payment_links/"+encodeURIComponent(sub.payment_reference),{
     headers:{"Authorization":"Basic "+btoa(keyId+":"+keySecret)}
   });
   const existingData=await existingResponse.json();
   if(!existingResponse.ok)return reply(502,{error:"razorpay_existing_link_lookup_failed"});
   return reply(200,{ok:true,paymentLinkId:existingData.id,paymentUrl:existingData.short_url,amountPaise:Number(existingData.amount||amount),expiresAt:existingData.expire_by,existing:true});
 }
 const payload={amount,currency:"INR",accept_partial:false,reference_id:subscriptionId,description:"Brunchy Restaurant subscription",customer:{name:sub.customer_name,contact:sub.customer_phone,...(sub.customer_email?{email:sub.customer_email}:{})},notify:{sms:true,email:false},reminder_enable:false,expire_by:Math.floor(Date.now()/1000)+1800,notes:{subscription_id:subscriptionId,campaign_id:sub.campaign_id}};
 const basic=btoa(keyId+":"+keySecret);
 const response=await fetch("https://api.razorpay.com/v1/payment_links",{method:"POST",headers:{"Authorization":"Basic "+basic,"Content-Type":"application/json"},body:JSON.stringify(payload)});
 const result=await response.json();
 if(!response.ok)return reply(502,{error:"razorpay_payment_link_failed",providerStatus:response.status,providerError:result.error?.description||"Payment provider rejected the request"});
 const {error:updateError}=await admin.from("campaign_subscriptions").update({payment_reference:result.id,updated_at:new Date().toISOString()}).eq("id",subscriptionId);
 if(updateError)return reply(500,{error:"payment_link_reference_save_failed"});
 await admin.from("campaign_payment_events").insert({subscription_id:subscriptionId,provider:"razorpay",provider_event_id:"payment-link-created-"+result.id,provider_payment_id:null,amount_paise:amount,status:"pending",payload_digest:null});
 return reply(200,{ok:true,paymentLinkId:result.id,paymentUrl:result.short_url,amountPaise:amount,expiresAt:result.expire_by});
});