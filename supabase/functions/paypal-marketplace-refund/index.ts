import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig } from '../_shared/paypal.ts';

const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,x-client-info,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS' };
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 const authorization=req.headers.get('Authorization')??'';
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!authorization||!url||!anon||!service) return json({error:'Refund service is not configured'},503);
 const user=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:auth,error:authError}=await user.auth.getUser();
 if(authError||!auth.user) return json({error:'Sign in required'},401);
 const {data:isAdmin,error:adminError}=await user.rpc('is_tikora_admin');
 if(adminError||isAdmin!==true) return json({error:'Administrator permission required'},403);
 let body:{refundId?:string};try{body=await req.json()}catch{return json({error:'Invalid request'},400)}
 if(!/^[0-9a-f-]{36}$/i.test(body.refundId??'')) return json({error:'Invalid refund request'},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:refund,error}=await admin.from('marketplace_refunds').select('*').eq('id',body.refundId).maybeSingle();
 if(error) return json({error:'Refund request could not be loaded'},500);
 if(!refund||refund.status!=='approved') return json({error:'Refund must be approved before processing'},409);
 const {data:order,error:orderError}=await admin.from('marketplace_orders').select('*').eq('id',refund.order_id).maybeSingle();
 if(orderError||!order?.provider_capture_id) return json({error:'Original PayPal capture is unavailable'},409);
 try{
  const config=getPayPalConfig('live'),token=await getPayPalAccessToken(config);
  const response=await fetch(config.apiBase+'/v2/payments/captures/'+encodeURIComponent(order.provider_capture_id)+'/refund',{
   method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','PayPal-Request-Id':refund.id.slice(0,36)},
   body:JSON.stringify({amount:{value:Number(refund.requested_amount).toFixed(2),currency_code:refund.currency_code}})
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.id) return json({error:'PayPal did not accept the refund. Review the provider response before retrying.'},502);
  const {error:updateError}=await admin.from('marketplace_refunds').update({status:'completed',provider_refund_id:result.id,updated_at:new Date().toISOString()}).eq('id',refund.id).eq('status','approved');
  if(updateError) return json({error:'PayPal refund succeeded but Tikora needs refund reconciliation. Contact support.'},503);
  const {data:paidRefunds}=await admin.from('marketplace_refunds').select('requested_amount').eq('order_id',order.id).eq('status','completed');
  const total=(paidRefunds??[]).reduce((sum:any,row:any)=>sum+Number(row.requested_amount),0);
  if(total>=Number(order.total_amount)){
   await admin.from('marketplace_orders').update({status:'refunded',updated_at:new Date().toISOString()}).eq('id',order.id);
   await admin.from('marketplace_seller_settlements').update({status:'reversed'}).in('order_item_id',(await admin.from('marketplace_order_items').select('id').eq('order_id',order.id)).data?.map((row:any)=>row.id)??[]).neq('status','paid');
   await admin.from('marketplace_affiliate_commissions').update({status:'reversed'}).in('order_item_id',(await admin.from('marketplace_order_items').select('id').eq('order_id',order.id)).data?.map((row:any)=>row.id)??[]).neq('status','paid');
  }else{
   await admin.from('marketplace_orders').update({status:'partially_refunded',updated_at:new Date().toISOString()}).eq('id',order.id);
   await admin.from('marketplace_seller_settlements').update({status:'held'}).in('order_item_id',(await admin.from('marketplace_order_items').select('id').eq('order_id',order.id)).data?.map((row:any)=>row.id)??[]).neq('status','paid');
  }
  return json({success:true,refundId:refund.id,providerRefundId:result.id});
 }catch(e){return json({error:e instanceof Error?e.message:'Refund provider unavailable'},503)}
});
