import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { getPayPalAccessToken, getPayPalConfig } from '../_shared/paypal.ts';

const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,x-client-info,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS' };
const json=(body:Record<string,unknown>,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 const authorization=req.headers.get('Authorization')??'';
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!authorization||!url||!anon||!service) return json({error:'Marketplace checkout is not configured'},503);
 const user=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
 const {data:auth,error:authError}=await user.auth.getUser();
 if(authError||!auth.user) return json({error:'Sign in to check out'},401);
 let body:{orderId?:string}; try{body=await req.json()}catch{return json({error:'Invalid request'},400)}
 if(!/^[0-9a-f-]{36}$/i.test(body.orderId??'')) return json({error:'Invalid marketplace order'},400);
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:order,error}=await admin.from('marketplace_orders').select('*').eq('id',body.orderId).eq('buyer_id',auth.user.id).maybeSingle();
 if(error) return json({error:'Order could not be verified'},500);
 if(!order||order.status!=='pending_payment'||new Date(order.reserved_until).getTime()<=Date.now()) return json({error:'Order is not payable or its stock reservation expired'},409);
 try{
  const config=getPayPalConfig('live');
  const token=await getPayPalAccessToken(config);
  const appResult=await admin.rpc('get_tikora_app_url');
  const appUrl=typeof appResult.data==='string'?appResult.data.replace(/\/$/,''):'';
  if(appResult.error||!appUrl||(!appUrl.startsWith('https://')&&!appUrl.includes('localhost'))) return json({error:'Secure checkout return URL is not configured'},503);
  let providerOrderId=order.provider_order_id as string|null;
  let providerOrder:any=null;
  if(providerOrderId){
   const lookup=await fetch(config.apiBase+'/v2/checkout/orders/'+encodeURIComponent(providerOrderId),{headers:{Authorization:'Bearer '+token}});
   if(!lookup.ok) return json({error:'Existing PayPal checkout could not be resumed'},502);
   providerOrder=await lookup.json();
  }else{
   const amount=Number(order.total_amount);
   if(!Number.isFinite(amount)||amount<=0) return json({error:'Order total is invalid'},409);
   const response=await fetch(config.apiBase+'/v2/checkout/orders',{
    method:'POST',
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','PayPal-Request-Id':String(order.id).slice(0,36)},
    body:JSON.stringify({
     intent:'CAPTURE',
     purchase_units:[{reference_id:order.id,custom_id:order.id,description:'Tikora Marketplace order '+order.id,amount:{currency_code:order.currency_code,value:amount.toFixed(2)}}],
     application_context:{brand_name:'Tikora',user_action:'PAY_NOW',return_url:appUrl+'/?marketplaceOrderId='+encodeURIComponent(order.id),cancel_url:appUrl+'/?marketplaceCancelled='+encodeURIComponent(order.id)}
    })
   });
   providerOrder=await response.json().catch(()=>({}));
   if(!response.ok||typeof providerOrder.id!=='string') return json({error:'PayPal could not create the checkout session'},502);
   providerOrderId=providerOrder.id;
   const {error:saveError}=await user.rpc('marketplace_set_provider_order',{p_order_id:order.id,p_provider_order_id:providerOrderId});
   if(saveError) return json({error:'PayPal checkout was created but could not be linked to your order. Contact support before retrying.'},503);
  }
  const approval=Array.isArray(providerOrder.links)?providerOrder.links.find((link:any)=>link.rel==='approve'||link.rel==='payer-action')?.href:null;
  if(typeof approval!=='string') return json({error:'PayPal did not return an approval link'},502);
  return json({success:true,orderId:order.id,providerOrderId,approvalUrl:approval});
 }catch(e){return json({error:e instanceof Error?e.message:'PayPal checkout unavailable'},503)}
});
