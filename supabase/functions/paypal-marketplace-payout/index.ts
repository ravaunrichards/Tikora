import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig } from '../_shared/paypal.ts';

const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,x-client-info,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS' };
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 const authorization=req.headers.get('Authorization')??'';
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!authorization||!url||!anon||!service)return json({error:'Seller payout service is not configured'},503);
 const user=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:auth,error:authError}=await user.auth.getUser();
 if(authError||!auth.user)return json({error:'Sign in required'},401);
 const {data:isAdmin,error:adminError}=await user.rpc('is_tikora_admin');
 if(adminError||isAdmin!==true)return json({error:'Administrator permission required'},403);
 let body:{settlementId?:string};try{body=await req.json()}catch{return json({error:'Invalid request'},400)}
 if(!/^[0-9a-f-]{36}$/i.test(body.settlementId??''))return json({error:'Invalid settlement'},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:settlement,error}=await admin.from('marketplace_seller_settlements').select('*').eq('id',body.settlementId).maybeSingle();
 if(error)return json({error:'Settlement could not be loaded'},500);
 if(!settlement)return json({error:'Settlement not found'},404);
 if(settlement.status==='processing'&&settlement.provider_payout_id)return json({success:true,alreadySubmitted:true,payoutBatchId:settlement.provider_payout_id});
 if(!['pending','eligible'].includes(settlement.status))return json({error:'Settlement is not eligible for payout'},409);
 const {data:seller,error:sellerError}=await admin.from('marketplace_seller_profiles').select('paypal_email,account_status,verification_status').eq('user_id',settlement.seller_id).maybeSingle();
 if(sellerError||!seller||seller.account_status!=='active'||seller.verification_status!=='verified'||!seller.paypal_email)return json({error:'Seller must be approved and provide a PayPal payout email'},409);
 const amount=Number(settlement.net_amount);
 if(!Number.isFinite(amount)||amount<=0)return json({error:'Settlement amount is invalid'},409);
 try{
  const config=getPayPalConfig('live'),token=await getPayPalAccessToken(config);
  const senderBatchId='TIKORA'+settlement.id.replaceAll('-','').slice(0,24);
  const response=await fetch(config.apiBase+'/v1/payments/payouts',{
   method:'POST',
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','PayPal-Request-Id':settlement.id.slice(0,36)},
   body:JSON.stringify({
    sender_batch_header:{sender_batch_id:senderBatchId,email_subject:'Your Tikora seller payout',email_message:'Your Tikora marketplace settlement has been submitted.'},
    items:[{recipient_type:'EMAIL',amount:{value:amount.toFixed(2),currency:settlement.currency_code},receiver:seller.paypal_email,note:'Tikora marketplace seller settlement',sender_item_id:settlement.id}]
   })
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok||typeof result.batch_header?.payout_batch_id!=='string')return json({error:result.message||'PayPal did not accept the payout. Check Payouts API permission and account funding.'},502);
  const batchId=result.batch_header.payout_batch_id;
  const {error:updateError}=await admin.from('marketplace_seller_settlements').update({status:result.batch_header.batch_status==='SUCCESS'?'paid':'processing',provider_payout_id:batchId,paid_at:result.batch_header.batch_status==='SUCCESS'?new Date().toISOString():null}).eq('id',settlement.id).in('status',['pending','eligible']);
  if(updateError)return json({error:'PayPal accepted the payout but Tikora reconciliation failed. Do not submit another payout; contact support.'},503);
  return json({success:true,payoutBatchId:batchId,payoutStatus:result.batch_header.batch_status});
 }catch(e){return json({error:e instanceof Error?e.message:'PayPal payout service unavailable'},503)}
});
