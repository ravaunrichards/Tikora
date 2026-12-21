import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig, verifyPayPalWebhook } from '../_shared/paypal.ts';

type Obj=Record<string,any>;
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
const sha256=async(value:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('');

Deno.serve(async(req:Request)=>{
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 const url=Deno.env.get('SUPABASE_URL'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!service) return json({error:'Webhook is not configured'},503);
 let raw:string,event:Obj;
 try{raw=await req.text();if(raw.length>256000)return json({error:'Payload too large'},413);event=JSON.parse(raw)}catch{return json({error:'Invalid webhook payload'},400)}
 if(typeof event?.id!=='string'||typeof event?.event_type!=='string') return json({error:'Webhook event identity is missing'},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  const config=getPayPalConfig('live',true),token=await getPayPalAccessToken(config);
  if(!await verifyPayPalWebhook(config,token,req,event,raw)) return json({error:'Webhook signature verification failed'},401);
  const hash=await sha256(raw);
  const {data:received,error:insertError}=await admin.from('marketplace_payment_events').insert({
   provider:'paypal',payment_environment:'live',provider_event_id:event.id,event_type:event.event_type,
   payload_sha256:hash,processing_status:'received'
  }).select('id').single();
  if(insertError?.code==='23505') return json({success:true,duplicate:true});
  if(insertError) return json({error:'Webhook event could not be recorded'},500);
  const resource:Obj=event.resource??{};
  let orderId=String(resource.custom_id??'');
  if(!orderId&&resource.supplementary_data?.related_ids?.order_id){
   const {data:order}=await admin.from('marketplace_orders').select('id').eq('provider_order_id',resource.supplementary_data.related_ids.order_id).maybeSingle();
   orderId=order?.id??'';
  }
  if(event.event_type==='PAYMENT.CAPTURE.COMPLETED'&&orderId){
   const {data:order}=await admin.from('marketplace_orders').select('*').eq('id',orderId).maybeSingle();
   if(order&&order.status==='pending_payment'){
    const providerOrderId=String(resource.supplementary_data?.related_ids?.order_id??order.provider_order_id??'');
    const {error}=await admin.rpc('marketplace_capture_order',{p_order_id:order.id,p_provider_order_id:providerOrderId,p_capture_id:String(resource.id??''),p_amount:Number(resource.amount?.value),p_currency_code:String(resource.amount?.currency_code??'')});
    if(error) throw new Error('marketplace_order_reconciliation_failed');
   }
  }
  if(['CUSTOMER.DISPUTE.CREATED','CUSTOMER.DISPUTE.UPDATED','CUSTOMER.DISPUTE.RESOLVED'].includes(event.event_type)){
   const captureId=String(resource.disputed_transactions?.[0]?.seller_transaction_id??resource.seller_transaction_id??'');
   const {data:order}=await admin.from('marketplace_orders').select('id').eq('provider_capture_id',captureId).maybeSingle();
   if(order){
    const status=event.event_type==='CUSTOMER.DISPUTE.RESOLVED'?'resolved':event.event_type==='CUSTOMER.DISPUTE.CREATED'?'open':'under_review';
    await admin.from('marketplace_disputes').upsert({order_id:order.id,provider_case_id:String(resource.dispute_id??resource.id),status,reason:String(resource.reason??''),amount:Number(resource.disputed_amount?.value??0),currency_code:String(resource.disputed_amount?.currency_code??''),provider_payload:resource,updated_at:new Date().toISOString()},{onConflict:'provider_case_id'});
    await admin.from('marketplace_orders').update({status:'disputed',updated_at:new Date().toISOString()}).eq('id',order.id);
   }
  }
  await admin.from('marketplace_payment_events').update({processing_status:'processed',processed_at:new Date().toISOString(),order_id:orderId||null}).eq('id',received.id);
  return json({success:true});
 }catch(e){
  return json({error:e instanceof Error?e.message:'Webhook processing failed'},500);
 }
});
