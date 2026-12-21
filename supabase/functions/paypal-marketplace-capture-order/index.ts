import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig, validCurrencyAmount } from '../_shared/paypal.ts';

const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,x-client-info,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS' };
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 const authorization=req.headers.get('Authorization')??'';
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!authorization||!url||!anon||!service) return json({error:'Marketplace capture is not configured'},503);
 const user=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:auth,error:authError}=await user.auth.getUser();
 if(authError||!auth.user) return json({error:'Sign in to complete payment'},401);
 let body:{providerOrderId?:string};try{body=await req.json()}catch{return json({error:'Invalid request'},400)}
 const providerOrderId=body.providerOrderId?.trim()??'';
 if(!/^[A-Z0-9-]{8,80}$/i.test(providerOrderId)) return json({error:'Invalid PayPal order ID'},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:order,error}=await admin.from('marketplace_orders').select('*').eq('provider_order_id',providerOrderId).eq('buyer_id',auth.user.id).maybeSingle();
 if(error) return json({error:'Order could not be verified'},500);
 if(!order) return json({error:'This payment does not belong to your account'},404);
 if(order.status==='paid') return json({success:true,orderId:order.id,alreadyCaptured:true});
 if(order.status!=='pending_payment'||new Date(order.reserved_until).getTime()<=Date.now()) return json({error:'Order is no longer payable'},409);
 try{
  const config=getPayPalConfig('live'),token=await getPayPalAccessToken(config);
  let captureOrder:any;
  const response=await fetch(config.apiBase+'/v2/checkout/orders/'+encodeURIComponent(providerOrderId)+'/capture',{
   method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','PayPal-Request-Id':String(order.id).slice(0,34)+'C'},body:'{}'
  });
  captureOrder=await response.json().catch(()=>({}));
  if(!response.ok){
   const already=Array.isArray(captureOrder.details)&&captureOrder.details.some((x:any)=>x.issue==='ORDER_ALREADY_CAPTURED');
   if(!already) return json({error:'PayPal could not confirm the payment'},409);
   const lookup=await fetch(config.apiBase+'/v2/checkout/orders/'+encodeURIComponent(providerOrderId),{headers:{Authorization:'Bearer '+token}});
   if(!lookup.ok) return json({error:'Existing PayPal capture could not be verified'},502);
   captureOrder=await lookup.json();
  }
  const unit=Array.isArray(captureOrder.purchase_units)?captureOrder.purchase_units.find((x:any)=>x.custom_id===order.id||x.reference_id===order.id):null;
  const captures=unit?.payments?.captures??[];
  const capture=captures.find((x:any)=>x.status==='COMPLETED');
  if(captureOrder.status!=='COMPLETED'||!unit||unit.custom_id!==order.id||!capture?.id||
   !validCurrencyAmount(capture.amount?.value,capture.amount?.currency_code,Number(order.total_amount),order.currency_code)){
   return json({error:'PayPal payment does not match this Tikora order'},409);
  }
  const {error:creditError}=await admin.rpc('marketplace_capture_order',{p_order_id:order.id,p_provider_order_id:providerOrderId,p_capture_id:capture.id,p_amount:Number(capture.amount.value),p_currency_code:capture.amount.currency_code});
  if(creditError) return json({error:'Payment confirmed but order reconciliation is pending. Contact support; do not pay again.'},503);
  return json({success:true,orderId:order.id,captureId:capture.id});
 }catch(e){return json({error:e instanceof Error?e.message:'PayPal capture unavailable'},503)}
});
