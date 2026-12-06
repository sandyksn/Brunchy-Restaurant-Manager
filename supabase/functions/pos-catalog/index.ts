import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"GET, OPTIONS"};
Deno.serve(async(req:Request)=>{
 const out=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="GET")return out({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!anon||!service)return out({error:"server_not_configured"},500);
 try{
  const auth=req.headers.get("Authorization");if(!auth?.startsWith("Bearer "))return out({error:"authentication_required"},401);
  const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data:{user},error:userError}=await userClient.auth.getUser();if(userError||!user)return out({error:"invalid_session"},401);
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:profile,error:profileError}=await admin.from("staff_profiles").select("role,is_active").eq("user_id",user.id).maybeSingle();
  if(profileError)throw profileError;
  if(!profile?.is_active||!["owner","manager","staff"].includes(profile.role))return out({error:"active_staff_profile_required"},403);
  const [items,categories,groups,modifiers,links]=await Promise.all([
   admin.from("menu_items").select("id,name,category,description,price,is_available,updated_at").eq("is_available",true).order("category").order("name"),
   admin.from("menu_categories").select("id,name,sort_order").eq("is_active",true).order("sort_order").order("name"),
   admin.from("menu_modifier_groups").select("id,name,min_select,max_select,is_required").eq("is_active",true).order("name"),
   admin.from("menu_modifiers").select("id,group_id,name,price_delta").eq("is_available",true).order("name"),
   admin.from("menu_item_modifier_groups").select("menu_item_id,group_id,sort_order").order("sort_order")
  ]);
  for(const x of [items,categories,groups,modifiers,links])if(x.error)throw x.error;
  return out({ok:true,role:profile.role,catalog:{items:items.data||[],categories:categories.data||[],modifierGroups:groups.data||[],modifiers:modifiers.data||[],itemModifierGroups:links.data||[]},serverTime:new Date().toISOString()});
 }catch(e){return out({error:e instanceof Error?e.message:"catalog_failed"},400);}
});