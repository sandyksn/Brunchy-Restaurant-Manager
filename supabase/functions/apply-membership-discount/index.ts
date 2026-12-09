import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const reply=(status:number,body:Record<string,unknown>)=>new Response(JSON.stringify(body),{status,headers:cors});
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return reply(405,{error:"method_not_allowed"});
 const auth=req.headers.get("Authorization");
 if(!auth?.startsWith("Bearer "))return reply(401,{error:"authentication_required"});
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return reply(500,{error:"server_configuration_missing"});
 const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error:userError}=await userClient.auth.getUser();
 if(userError||!user)return reply(401,{error:"invalid_session"});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:staff,error:staffError}=await admin.from("staff_profiles").select("role,is_active").eq("user_id",user.id).maybeSingle();
 if(staffError)return reply(500,{error:"staff_lookup_failed"});
 if(!staff?.is_active||!["owner","manager","staff"].includes(staff.role))return reply(403,{error:"staff_permission_denied"});
 let body:any;try{body=await req.json()}catch{return reply(400,{error:"invalid_json"})}
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const subscriptionId=String(body.subscriptionId||""),orderId=String(body.orderId||""),requestId=String(body.requestId||crypto.randomUUID());
 if(!uuid.test(subscriptionId)||!uuid.test(orderId)||!uuid.test(requestId))return reply(400,{error:"invalid_discount_request"});
 const {data,error}=await admin.rpc("apply_membership_discount",{p_subscription_id:subscriptionId,p_order_id:orderId,p_request_id:requestId,p_actor_user_id:user.id});
 if(error)return reply(500,{error:"membership_discount_failed"});
 const result=data as Record<string,unknown>;
 return reply(result.ok===true?200:409,result);
});