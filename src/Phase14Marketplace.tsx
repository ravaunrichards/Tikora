import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './phase14-marketplace.css'

type Product = { id:string; seller_id:string; category_id:string|null; title:string; description:string; price:number; currency_code:string; stock_quantity:number; reserved_quantity?:number; available_quantity?:number; sku?:string|null; status?:string; created_at:string }
type Category = { id:string; name:string; slug:string }
type CartRow = { id:string; product_id:string; quantity:number; referral_code:string|null; product:Product|null }
type Order = { id:string; total_amount:number; currency_code:string; status:string; created_at:string; provider_capture_id:string|null }
type Seller = { user_id:string; store_name:string; store_slug:string; bio:string; account_status:string; verification_status:string; paypal_email:string|null }

type Props = { session:Session|null; onNotify?:(message:string)=>void }
const money=(amount:number,currency:string)=>new Intl.NumberFormat(undefined,{style:'currency',currency,maximumFractionDigits:2}).format(Number(amount||0))
const err=(value:any)=>value?.message||String(value||'Request failed')

export default function Phase14Marketplace({session,onNotify}:Props){
 const [tab,setTab]=useState<'shop'|'cart'|'orders'|'seller'|'affiliate'|'ads'>('shop')
 const [products,setProducts]=useState<Product[]>([])
 const [productMedia,setProductMedia]=useState<Record<string,{url:string;type:string}[]>>({})
 const [categories,setCategories]=useState<Category[]>([])
 const [sellerDirectory,setSellerDirectory]=useState<Record<string,{store_name:string;store_slug:string}>>({})
 const [cart,setCart]=useState<CartRow[]>([])
 const [orders,setOrders]=useState<Order[]>([])
 const [seller,setSeller]=useState<Seller|null>(null)
 const [sellerItems,setSellerItems]=useState<any[]>([])
 const [sellerProducts,setSellerProducts]=useState<Product[]>([])
 const [sellerSettlements,setSellerSettlements]=useState<any[]>([])
 const [affiliateCommissions,setAffiliateCommissions]=useState<any[]>([])
 const [affiliatePartnerships,setAffiliatePartnerships]=useState<any[]>([])
 const [buyerOrderItems,setBuyerOrderItems]=useState<any[]>([])
 const [campaigns,setCampaigns]=useState<any[]>([])
 const [sponsoredAds,setSponsoredAds]=useState<any[]>([])
 const [sponsoredAdMedia,setSponsoredAdMedia]=useState<Record<string,{url:string;type:string}>>({})
 const [campaignMetrics,setCampaignMetrics]=useState<Record<string,any>>({})
 const [advertiser,setAdvertiser]=useState<any>(null)
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [search,setSearch]=useState('')
 const [category,setCategory]=useState('all')
 const [referralCode,setReferralCode]=useState('')
 const [shipping,setShipping]=useState({name:'',address:'',city:'',country:'Jamaica',postalCode:''})
 const [sellerDraft,setSellerDraft]=useState({store_name:'',store_slug:'',bio:'',paypal_email:''})
 const [productDraft,setProductDraft]=useState({id:'',category_id:'',title:'',description:'',price:'',currency_code:'USD',stock:'1',sku:''})
 const [mediaProductId,setMediaProductId]=useState('')
 const [refundReason,setRefundReason]=useState('Item not as described')
 const [advertiserDraft,setAdvertiserDraft]=useState({business_name:'',website_url:''})
 const [campaignDraft,setCampaignDraft]=useState({name:'',objective:'sales',billing_model:'cpm',bid_amount:'2',daily_budget:'5',total_budget:'50',currency_code:'USD',region:'',language:'',})
 const [creativeDraft,setCreativeDraft]=useState({campaign_id:'',headline:'',body:'',destination_url:'',creative_type:'image',media_path:''})
 const [affiliateDraft,setAffiliateDraft]=useState({seller_id:'',referral_code:'',commission_bps:'500'})
 const [tagDraft,setTagDraft]=useState({product_id:'',content_id:'',content_type:'post',promotion_type:'organic'})

 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);return}
  const db=supabase as any
  setLoading(true);setError('')
  try{
   const [p,c,sellerDirectoryResult,cartResult,orderResult,sellerResult,itemsResult,productsResult,settlementsResult,advertiserResult,campaignResult]=await Promise.all([
    db.from('marketplace_public_products').select('*').order('created_at',{ascending:false}).limit(60),
    db.from('marketplace_categories').select('id,name,slug').eq('active',true).order('sort_order'),
    db.from('marketplace_public_seller_profiles').select('user_id,store_name,store_slug'),
    session?db.from('marketplace_cart_items').select('id,product_id,quantity,referral_code').eq('user_id',session.user.id):Promise.resolve({data:[],error:null}),
    session?db.from('marketplace_orders').select('id,total_amount,currency_code,status,created_at,provider_capture_id').eq('buyer_id',session.user.id).order('created_at',{ascending:false}).limit(30):Promise.resolve({data:[],error:null}),
    session?db.from('marketplace_seller_profiles').select('*').eq('user_id',session.user.id).maybeSingle():Promise.resolve({data:null,error:null}),
    session?db.from('marketplace_order_items').select('id,order_id,title_snapshot,quantity,line_total,currency_code,fulfillment_status,tracking_number,tracking_url,marketplace_orders!inner(status,created_at,buyer_id)').eq('seller_id',session.user.id).order('created_at',{ascending:false}).limit(50):Promise.resolve({data:[],error:null}),
    session?db.from('marketplace_products').select('*').eq('seller_id',session.user.id).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null}),
    session?db.from('marketplace_seller_settlements').select('*').eq('seller_id',session.user.id).order('created_at',{ascending:false}).limit(50):Promise.resolve({data:[],error:null}),
    session?db.from('marketplace_advertiser_accounts').select('*').eq('user_id',session.user.id).maybeSingle():Promise.resolve({data:null,error:null}),
    session?db.from('marketplace_ad_campaigns').select('*').eq('advertiser_id',session.user.id).order('created_at',{ascending:false}):Promise.resolve({data:[],error:null})
   ])
   if(p.error)throw p.error
   setProducts(p.data??[]);setCategories(c.data??[]);setOrders(orderResult.data??[])
   setSellerDirectory(Object.fromEntries((sellerDirectoryResult.data??[]).map((row:any)=>[row.user_id,{store_name:row.store_name,store_slug:row.store_slug}])))
   const cartProductIds=(cartResult.data??[]).map((row:any)=>row.product_id)
   const cartProducts=cartProductIds.length?await db.from('marketplace_public_products').select('*').in('id',cartProductIds):{data:[]}
   const cartProductMap=Object.fromEntries((cartProducts.data??[]).map((row:any)=>[row.id,row]))
   setCart((cartResult.data??[]).map((row:any)=>({...row,product:cartProductMap[row.product_id]??null})))
   const productIds=(p.data??[]).map((row:any)=>row.id)
   if(productIds.length){
    const mediaResult=await db.from('marketplace_product_media').select('product_id,storage_path,media_type,position').in('product_id',productIds).order('position')
    const mediaMap:Record<string,{url:string;type:string}[]>={}
    for(const row of mediaResult.data??[]){const signed=await supabase!.storage.from('tikora-marketplace-media').createSignedUrl(row.storage_path,3600);if(signed.data?.signedUrl)(mediaMap[row.product_id]??=[]).push({url:signed.data.signedUrl,type:row.media_type})}
    setProductMedia(mediaMap)
   }else setProductMedia({})
   setSeller(sellerResult.data??null);setSellerItems(itemsResult.data??[]);setSellerProducts(productsResult.data??[]);setSellerSettlements(settlementsResult.data??[]);setAdvertiser(advertiserResult.data??null);setCampaigns(campaignResult.data??[])
   if(session){
    const buyerItems=orderResult.data?.length?await db.from('marketplace_order_items').select('id,order_id,title_snapshot,quantity,fulfillment_status,tracking_number,tracking_url').in('order_id',orderResult.data.map((row:any)=>row.id)): {data:[]}
    setBuyerOrderItems(buyerItems.data??[])
    const [commissionResult,creatorPartnershipResult,sellerPartnershipResult]=await Promise.all([
     db.from('marketplace_affiliate_commissions').select('*').eq('creator_id',session.user.id).order('created_at',{ascending:false}).limit(50),
     db.from('marketplace_affiliate_partnerships').select('*').eq('creator_id',session.user.id).order('created_at',{ascending:false}).limit(50),
     db.from('marketplace_affiliate_partnerships').select('*').eq('seller_id',session.user.id).order('created_at',{ascending:false}).limit(50)
    ])
    setAffiliateCommissions(commissionResult.data??[])
    const partnerships=[...(creatorPartnershipResult.data??[]),...(sellerPartnershipResult.data??[])]
    setAffiliatePartnerships(Array.from(new Map(partnerships.map((row:any)=>[row.id,row])).values()))
    const ads=await db.rpc('marketplace_get_sponsored_ads',{p_region:null,p_language:(navigator.language||'en').split('-')[0],p_limit:3})
    setSponsoredAds(ads.data??[])
    const adMedia:Record<string,{url:string;type:string}>={}
    for(const ad of ads.data??[]){if(ad.media_path){const signed=await supabase!.storage.from('tikora-marketplace-media').createSignedUrl(ad.media_path,3600);if(signed.data?.signedUrl)adMedia[ad.creative_id]={url:signed.data.signedUrl,type:ad.media_path.match(/\.(mp4|webm)$/i)?'video':'image'}}}
    setSponsoredAdMedia(adMedia)
    const metrics=await Promise.all((campaignResult.data??[]).map(async(row:any)=>{const result=await db.rpc('marketplace_get_campaign_analytics',{p_campaign_id:row.id});return [row.id,result.data?.[0]??result.data??null]}))
    setCampaignMetrics(Object.fromEntries(metrics))
   }else{setSponsoredAds([]);setSponsoredAdMedia({});setCampaignMetrics({});setBuyerOrderItems([]);setSellerProducts([]);setSellerSettlements([]);setAffiliateCommissions([]);setAffiliatePartnerships([])}
   if(sellerResult.data)setSellerDraft({store_name:sellerResult.data.store_name,store_slug:sellerResult.data.store_slug,bio:sellerResult.data.bio??'',paypal_email:sellerResult.data.paypal_email??''})
   if(advertiserResult.data)setAdvertiserDraft({business_name:advertiserResult.data.business_name,website_url:advertiserResult.data.website_url??''})
  }catch(e){setError(err(e))}
  finally{setLoading(false)}
 },[session?.user.id])

 useEffect(()=>{void load()},[load])
 useEffect(()=>{
  if(!session||!supabase)return
  const params=new URLSearchParams(window.location.search)
  const orderId=params.get('marketplaceOrderId')
  if(!orderId)return
  const token=params.get('token')
  if(!token)return
  let active=true
  setBusy(true)
  void (supabase as any).functions.invoke('paypal-marketplace-capture-order',{body:{providerOrderId:token}})
   .then(({data,error}:any)=>{if(!active)return;if(error)throw error;if(!data?.success)throw new Error(data?.error||'Payment confirmation failed');onNotify?.('Marketplace payment confirmed.');void load()})
   .catch((e:any)=>{if(active)setError(err(e))})
   .finally(()=>{if(active)setBusy(false);const clean=new URL(window.location.href);clean.searchParams.delete('marketplaceOrderId');clean.searchParams.delete('token');window.history.replaceState({},'',clean.toString())})
  return()=>{active=false}
 },[session?.user.id,load,onNotify])
 useEffect(()=>{if(!session||!supabase)return;for(const ad of sponsoredAds){void (supabase as any).functions.invoke('marketplace-ad-event',{body:{campaignId:ad.campaign_id,creativeId:ad.creative_id,eventType:'impression'}})}},[session?.user.id,sponsoredAds])

 async function run(action:()=>Promise<any>,success:string){
  if(!session){setError('Sign in to use marketplace features.');return}
  setBusy(true);setError('')
  try{await action();onNotify?.(success);await load()}
  catch(e){setError(err(e))}
  finally{setBusy(false)}
 }

 async function saveSeller(e:FormEvent){
  e.preventDefault()
  await run(async()=>{
   const db=supabase as any
   const {data,error}=await db.rpc('marketplace_upsert_seller_profile',{p_store_name:sellerDraft.store_name,p_store_slug:sellerDraft.store_slug,p_bio:sellerDraft.bio})
   if(error)throw error
   if(sellerDraft.paypal_email){const result=await db.rpc('marketplace_set_seller_payout_email',{p_paypal_email:sellerDraft.paypal_email});if(result.error)throw result.error}
   setSeller(data)
  },'Seller application saved. Await Tikora review.')
 }

 async function saveProduct(e:FormEvent){
  e.preventDefault()
  await run(async()=>{
   const {data,error}=await (supabase as any).rpc('marketplace_save_product',{p_product_id:productDraft.id||null,p_category_id:productDraft.category_id||null,p_title:productDraft.title,p_description:productDraft.description,p_price:Number(productDraft.price),p_currency_code:productDraft.currency_code,p_stock:Number(productDraft.stock),p_sku:productDraft.sku||null,p_status:'active'})
   if(error)throw error
   setMediaProductId(data);setProductDraft({id:'',category_id:'',title:'',description:'',price:'',currency_code:'USD',stock:'1',sku:''})
  },'Product listing saved.')
 }

 async function uploadMedia(file:File|null){
  if(!file||!supabase||!session||!mediaProductId)return
  if(!['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm'].includes(file.type)||file.size>50*1024*1024){setError('Choose a supported image or video under 50 MB.');return}
  await run(async()=>{
   const path=session.user.id+'/'+mediaProductId+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_')
   const {error:uploadError}=await supabase!.storage.from('tikora-marketplace-media').upload(path,file,{contentType:file.type,upsert:false})
   if(uploadError)throw uploadError
   const {error:rowError}=await (supabase as any).from('marketplace_product_media').insert({product_id:mediaProductId,seller_id:session.user.id,storage_path:path,media_type:file.type.startsWith('video/')?'video':'image',mime_type:file.type,size_bytes:file.size})
   if(rowError){await supabase!.storage.from('tikora-marketplace-media').remove([path]);throw rowError}
  },'Product media uploaded.')
 }

 async function addToCart(productId:string){
  await run(async()=>{const {error}=await (supabase as any).rpc('marketplace_add_to_cart',{p_product_id:productId,p_quantity:1,p_referral_code:referralCode||null});if(error)throw error},'Added to cart.')
 }

 async function checkout(){
  if(!shipping.name.trim()||!shipping.address.trim()||!shipping.city.trim()||!shipping.country.trim()){setError('Complete the shipping name, address, city and country.');return}
  await run(async()=>{
   const db=supabase as any
   const {data:order,error}=await db.rpc('marketplace_create_order',{p_request_id:crypto.randomUUID(),p_shipping_address:shipping})
   if(error)throw error
   const {data,error:checkoutError}=await db.functions.invoke('paypal-marketplace-create-order',{body:{orderId:order.id}})
   if(checkoutError)throw checkoutError
   if(!data?.approvalUrl)throw new Error(data?.error||'PayPal approval link unavailable')
   window.location.assign(data.approvalUrl)
  },'Opening secure PayPal checkout.')
 }

 async function openDispute(order:Order){
  const reason=window.prompt('Describe the order issue for Tikora support:')
  if(!reason?.trim())return
  await run(async()=>{const {error}=await (supabase as any).rpc('marketplace_open_dispute',{p_order_id:order.id,p_reason:reason.trim()});if(error)throw error},'Dispute opened for review.')
 }

 async function requestRefund(order:Order){
  const reason=window.prompt('Tell us why you are requesting a refund:',refundReason)
  if(!reason?.trim())return
  await run(async()=>{const {error}=await (supabase as any).rpc('marketplace_request_refund',{p_order_id:order.id,p_amount:Number(order.total_amount),p_reason:reason.trim()});if(error)throw error},'Refund request submitted for review.')
 }

 async function updateFulfillment(item:any,status:string){
  const trackingNumber=status==='shipped'?window.prompt('Tracking number (optional):')??null:item.tracking_number
  const trackingUrl=status==='shipped'?window.prompt('HTTPS tracking URL (optional):')??null:item.tracking_url
  await run(async()=>{const {error}=await (supabase as any).rpc('marketplace_seller_update_fulfillment',{p_order_item_id:item.id,p_status:status,p_tracking_number:trackingNumber,p_tracking_url:trackingUrl});if(error)throw error},'Order fulfillment updated.')
 }

 async function saveAdvertiser(e:FormEvent){
  e.preventDefault()
  await run(async()=>{const {error}=await (supabase as any).rpc('marketplace_upsert_advertiser',{p_business_name:advertiserDraft.business_name,p_website_url:advertiserDraft.website_url||null});if(error)throw error},'Advertiser profile saved; verification is required before campaigns can run.')
 }

 async function submitCampaign(e:FormEvent){
  e.preventDefault()
  await run(async()=>{
   const targeting={region:campaignDraft.region||undefined,language:campaignDraft.language||undefined}
   const {data,error}=await (supabase as any).rpc('marketplace_submit_ad_campaign',{p_campaign_id:null,p_name:campaignDraft.name,p_objective:campaignDraft.objective,p_daily_budget:Number(campaignDraft.daily_budget),p_total_budget:Number(campaignDraft.total_budget),p_currency_code:campaignDraft.currency_code,p_billing_model:campaignDraft.billing_model,p_bid_amount:Number(campaignDraft.bid_amount),p_targeting:targeting,p_starts_at:null,p_ends_at:null})
   if(error)throw error
   setCreativeDraft({...creativeDraft,campaign_id:data})
  },'Campaign submitted for advertising review.')
 }

 async function uploadAdMedia(file:File|null){
  if(!file||!supabase||!session||!creativeDraft.campaign_id)return
  if(!['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm'].includes(file.type)||file.size>50*1024*1024){setError('Choose a supported ad image or video under 50 MB.');return}
  await run(async()=>{const path=session.user.id+'/ads/'+creativeDraft.campaign_id+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');const {error}=await supabase!.storage.from('tikora-marketplace-media').upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;setCreativeDraft({...creativeDraft,media_path:path,creative_type:file.type.startsWith('video/')?'video':'image'})},'Advertising creative media uploaded.')
 }
 async function createCreative(e:FormEvent){
  e.preventDefault()
  await run(async()=>{const {error}=await (supabase as any).rpc('marketplace_create_ad_creative',{p_campaign_id:creativeDraft.campaign_id,p_headline:creativeDraft.headline,p_body:creativeDraft.body,p_destination_url:creativeDraft.destination_url||null,p_media_path:creativeDraft.media_path||null,p_creative_type:creativeDraft.creative_type});if(error)throw error},'Ad creative saved.')
 }

 async function createAffiliate(e:FormEvent){
  e.preventDefault()
  await run(async()=>{const {error}=await (supabase as any).rpc('marketplace_create_affiliate_partnership',{p_seller_id:affiliateDraft.seller_id,p_referral_code:affiliateDraft.referral_code.toUpperCase(),p_commission_bps:Number(affiliateDraft.commission_bps)});if(error)throw error},'Affiliate request submitted.')
 }

 async function tagProduct(e:FormEvent){
  e.preventDefault()
  await run(async()=>{const {error}=await (supabase as any).rpc('marketplace_tag_product',{p_product_id:tagDraft.product_id,p_content_type:tagDraft.content_type,p_content_id:tagDraft.content_id,p_promotion_type:tagDraft.promotion_type});if(error)throw error},'Product tag saved with its promotion disclosure.')
 }

 const filtered=products.filter(p=>(category==='all'||p.category_id===category)&&(!search||p.title.toLowerCase().includes(search.toLowerCase())||p.description.toLowerCase().includes(search.toLowerCase())))
 const cartTotal=cart.reduce((sum,row)=>sum+(Number(row.product?.price??0)*row.quantity),0)
 const signedIn=Boolean(session)
 return <main className="phase14-shell">
  <header className="phase14-heading"><div><span className="phase14-eyebrow">TIKORA COMMERCE</span><h1>Marketplace</h1><p>Discover products, shop creator stores, track orders and promote products transparently.</p></div><div className="phase14-trust"><strong>Protected checkout</strong><span>Payments verified server-side</span></div></header>
  <nav className="phase14-tabs" aria-label="Marketplace sections">{(['shop','cart','orders','seller','affiliate','ads'] as const).map(item=><button key={item} className={tab===item?'active':''} onClick={()=>setTab(item)}>{({shop:'Discover',cart:'Cart ('+cart.length+')',orders:'Orders',seller:'Seller Studio',affiliate:'Affiliates',ads:'Advertising'} as any)[item]}</button>)}</nav>
  {error&&<div className="phase14-alert" role="alert">{error}</div>}
  {!signedIn&&<div className="phase14-note">Sign in to add items to your cart, apply as a seller, or manage campaigns.</div>}
  {loading?<div className="phase14-empty">Loading marketplace…</div>:<>
  {tab==='shop'&&<section>
   <div className="phase14-search"><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search products and stores"/><select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
   <label className="phase14-referral">Affiliate code (optional)<input value={referralCode} onChange={e=>setReferralCode(e.target.value.toUpperCase())} placeholder="Creator referral code"/></label>
   {sponsoredAds.length>0&&<section className="phase14-sponsored"><div className="phase14-sponsored-heading"><strong>Sponsored</strong><span>Paid placements</span></div><div className="phase14-sponsored-grid">{sponsoredAds.map((ad:any)=><article key={ad.creative_id}><span className="phase14-sponsored-label">{ad.disclosure_label||'Sponsored'}</span>{sponsoredAdMedia[ad.creative_id]?.type==='video'?<video className="phase14-sponsored-media" src={sponsoredAdMedia[ad.creative_id].url} controls preload="metadata"/>:sponsoredAdMedia[ad.creative_id]?.url&&<img className="phase14-sponsored-media" src={sponsoredAdMedia[ad.creative_id].url} alt={ad.headline}/>}<h3>{ad.headline}</h3><p>{ad.body}</p>{ad.destination_url&&<a href={ad.destination_url} target="_blank" rel="noreferrer" onClick={()=>void (supabase as any).functions.invoke('marketplace-ad-event',{body:{campaignId:ad.campaign_id,creativeId:ad.creative_id,eventType:'click'}})}>Learn more ↗</a>}</article>)}</div></section>}
   <div className="phase14-product-grid">{filtered.map(p=><article className="phase14-product" key={p.id}><div className="phase14-product-art">{productMedia[p.id]?.[0]?.type==='video'?<video src={productMedia[p.id][0].url} controls preload="metadata"/>:productMedia[p.id]?.[0]?.url?<img src={productMedia[p.id][0].url} alt={p.title}/>:<span>TK</span>}</div><div className="phase14-product-copy"><span className="phase14-pill">Tikora Marketplace</span><small>by {sellerDirectory[p.seller_id]?.store_name||'Verified seller'}</small><h3>{p.title}</h3><p>{p.description||'Discover this creator marketplace listing.'}</p><strong>{money(p.price,p.currency_code)}</strong><small>{Math.max(0,p.available_quantity??(p.stock_quantity-(p.reserved_quantity??0)))} available</small><button disabled={!signedIn||busy||(p.available_quantity??(p.stock_quantity-(p.reserved_quantity??0)))<=0} onClick={()=>void addToCart(p.id)}>Add to cart</button></div></article>)}</div>
   {!filtered.length&&<div className="phase14-empty">No products match this search yet.</div>}
  </section>}
  {tab==='cart'&&<section className="phase14-panel"><h2>Your shopping cart</h2>{cart.map(row=><div className="phase14-line" key={row.id}><span>{row.product?.title||'Unavailable product'} × {row.quantity}</span><strong>{row.product?money(Number(row.product.price)*row.quantity,row.product.currency_code):'—'}</strong></div>)}<div className="phase14-total"><span>Estimated total</span><strong>{money(cartTotal,cart[0]?.product?.currency_code||'USD')}</strong></div>
   <form className="phase14-form" onSubmit={e=>{e.preventDefault();void checkout()}}><h3>Delivery details</h3>{(['name','address','city','country','postalCode'] as const).map(k=><label key={k}>{({name:'Full name',address:'Delivery address',city:'City / Parish',country:'Country',postalCode:'Postal code'} as any)[k]}<input required={k!=='postalCode'} value={shipping[k]} onChange={e=>setShipping({...shipping,[k]:e.target.value})}/></label>)}<button disabled={!cart.length||busy||!signedIn}>Continue to secure PayPal checkout</button></form>
  </section>}
  {tab==='orders'&&<section className="phase14-panel"><h2>Purchase history & order tracking</h2>{orders.map(order=><article className="phase14-order" key={order.id}><div><strong>Order {order.id.slice(0,8).toUpperCase()}</strong><small>{new Date(order.created_at).toLocaleString()}</small></div><span className={'phase14-status '+order.status}>{order.status.replaceAll('_',' ')}</span><strong>{money(order.total_amount,order.currency_code)}</strong>{order.status!=='pending_payment'&&order.status!=='cancelled'&&order.status!=='refunded'&&<><button disabled={busy} onClick={()=>void requestRefund(order)}>Request refund</button><button disabled={busy} onClick={()=>void openDispute(order)}>Open dispute</button></>}{buyerOrderItems.filter(item=>item.order_id===order.id).map(item=><small key={item.id}>{item.title_snapshot}: {item.fulfillment_status}{item.tracking_url&&<a href={item.tracking_url} target="_blank" rel="noreferrer"> · Track</a>}</small>)}</article>)}{!orders.length&&<div className="phase14-empty">Your purchases will appear here.</div>}</section>}
  {tab==='seller'&&<section className="phase14-panel"><h2>Seller Studio</h2><p>Seller approval and identity checks are separate from advertising and PayPal payout details.</p>
   <form className="phase14-form" onSubmit={saveSeller}><h3>{seller?'Store profile':'Apply to become a seller'}</h3><label>Store name<input required value={sellerDraft.store_name} onChange={e=>setSellerDraft({...sellerDraft,store_name:e.target.value})}/></label><label>Store URL slug<input required pattern="[a-z0-9][a-z0-9-]{2,39}" value={sellerDraft.store_slug} onChange={e=>setSellerDraft({...sellerDraft,store_slug:e.target.value.toLowerCase()})}/></label><label>Store description<textarea value={sellerDraft.bio} onChange={e=>setSellerDraft({...sellerDraft,bio:e.target.value})}/></label><label>PayPal payout email (not verified)<input type="email" value={sellerDraft.paypal_email} onChange={e=>setSellerDraft({...sellerDraft,paypal_email:e.target.value})}/></label><button disabled={busy}>{seller?'Save seller profile':'Submit seller application'}</button></form>
   {seller&&<div className="phase14-note">Seller status: <strong>{seller.account_status}</strong> · Verification: <strong>{seller.verification_status}</strong>. {seller.account_status!=='active'||seller.verification_status!=='verified'?'Product publishing unlocks after admin approval.':''}</div>}
   {seller?.account_status==='active'&&seller.verification_status==='verified'&&<><form className="phase14-form" onSubmit={saveProduct}><h3>Create a product listing</h3><label>Product title<input required minLength={3} maxLength={120} value={productDraft.title} onChange={e=>setProductDraft({...productDraft,title:e.target.value})}/></label><label>Category<select value={productDraft.category_id} onChange={e=>setProductDraft({...productDraft,category_id:e.target.value})}><option value="">Choose category</option>{categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Description<textarea value={productDraft.description} onChange={e=>setProductDraft({...productDraft,description:e.target.value})}/></label><div className="phase14-form-row"><label>Price<input required type="number" min="0.01" step="0.01" value={productDraft.price} onChange={e=>setProductDraft({...productDraft,price:e.target.value})}/></label><label>Currency<input maxLength={3} value={productDraft.currency_code} onChange={e=>setProductDraft({...productDraft,currency_code:e.target.value.toUpperCase()})}/></label><label>Inventory<input type="number" min="0" value={productDraft.stock} onChange={e=>setProductDraft({...productDraft,stock:e.target.value})}/></label></div><label>SKU (optional)<input value={productDraft.sku} onChange={e=>setProductDraft({...productDraft,sku:e.target.value})}/></label><button disabled={busy}>Publish listing</button></form>
    {mediaProductId&&<div className="phase14-upload"><strong>Upload product photos or video</strong><input type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm" onChange={e=>void uploadMedia(e.currentTarget.files?.[0]??null)}/><small>Private storage with seller ownership checks; max 50 MB.</small></div>}
   </>}
   <div className="phase14-seller-stats"><article><small>Active listings</small><strong>{sellerProducts.filter(p=>p.status==='active').length}</strong></article><article><small>Seller order items</small><strong>{sellerItems.length}</strong></article><article><small>Net settlement value</small><strong>{money(sellerSettlements.reduce((sum,row)=>sum+Number(row.net_amount||0),0),sellerSettlements[0]?.currency_code||'USD')}</strong></article><article><small>Pending / held</small><strong>{sellerSettlements.filter(row=>['pending','eligible','held','processing'].includes(row.status)).length}</strong></article></div>
   <h3>Your listings</h3>{sellerProducts.map(product=><article className="phase14-order" key={product.id}><div><strong>{product.title}</strong><small>{money(product.price,product.currency_code)} · {product.stock_quantity-(product.reserved_quantity??0)} available</small></div><span className="phase14-status">{product.status}</span><button disabled={busy} onClick={()=>setProductDraft({id:product.id,category_id:product.category_id??'',title:product.title,description:product.description,price:String(product.price),currency_code:product.currency_code,stock:String(product.stock_quantity),sku:product.sku??''})}>Edit listing</button></article>)}
   <h3>Seller settlements</h3>{sellerSettlements.map(row=><article className="phase14-order" key={row.id}><strong>{money(row.net_amount,row.currency_code)}</strong><span className="phase14-status">{row.status}</span><small>{row.provider_payout_id||'Awaiting payout'}</small></article>)}
   <h3>Seller orders</h3>{sellerItems.map(item=><article className="phase14-order" key={item.id}><div><strong>{item.title_snapshot} × {item.quantity}</strong><small>Order {item.order_id.slice(0,8)} · {item.marketplace_orders?.status}</small></div><span className="phase14-status">{item.fulfillment_status}</span><strong>{money(item.line_total,item.currency_code)}</strong>{item.fulfillment_status!=='delivered'&&<button disabled={busy} onClick={()=>void updateFulfillment(item,item.fulfillment_status==='unfulfilled'?'processing':item.fulfillment_status==='processing'?'shipped':'delivered')}>Mark {item.fulfillment_status==='unfulfilled'?'processing':item.fulfillment_status==='processing'?'shipped':'delivered'}</button>}{item.tracking_url&&<a href={item.tracking_url} target="_blank" rel="noreferrer">Track shipment</a>}</article>)}
  </section>}
  {tab==='affiliate'&&<section className="phase14-panel"><h2>Creator affiliate partnerships</h2><p>Apply to promote a verified seller’s products. Commission is tracked per paid order item and deducted from seller settlement.</p><form className="phase14-form" onSubmit={createAffiliate}><label>Seller account ID<input required value={affiliateDraft.seller_id} onChange={e=>setAffiliateDraft({...affiliateDraft,seller_id:e.target.value})}/></label><label>Referral code<input required value={affiliateDraft.referral_code} onChange={e=>setAffiliateDraft({...affiliateDraft,referral_code:e.target.value.toUpperCase()})}/></label><label>Commission (basis points)<input type="number" min="0" max="5000" value={affiliateDraft.commission_bps} onChange={e=>setAffiliateDraft({...affiliateDraft,commission_bps:e.target.value})}/></label><button disabled={busy}>Request partnership</button></form>
   <div className="phase14-seller-stats"><article><small>Tracked commissions</small><strong>{money(affiliateCommissions.reduce((sum,row)=>sum+Number(row.amount||0),0),affiliateCommissions[0]?.currency_code||'USD')}</strong></article><article><small>Pending commissions</small><strong>{affiliateCommissions.filter(row=>row.status==='pending'||row.status==='eligible').length}</strong></article><article><small>Partnerships</small><strong>{affiliatePartnerships.length}</strong></article></div><h3>Your affiliate partnerships</h3>{affiliatePartnerships.map(row=><article className="phase14-order" key={row.id}><strong>{row.referral_code}</strong><span>{(Number(row.commission_bps)/100).toFixed(2)}%</span><span className="phase14-status">{row.status}</span><small>{row.creator_id===session?.user.id?'Creator':'Seller'} partnership</small></article>)}<h3>Your commission history</h3>{affiliateCommissions.map(row=><article className="phase14-order" key={row.id}><strong>{money(row.amount,row.currency_code)}</strong><span className="phase14-status">{row.status}</span><small>{new Date(row.created_at).toLocaleDateString()}</small></article>)}
   <form className="phase14-form" onSubmit={tagProduct}><h3>Tag a product in your post or LIVE</h3><label>Product ID<input required value={tagDraft.product_id} onChange={e=>setTagDraft({...tagDraft,product_id:e.target.value})}/></label><label>Post / LIVE room ID<input required value={tagDraft.content_id} onChange={e=>setTagDraft({...tagDraft,content_id:e.target.value})}/></label><label>Content type<select value={tagDraft.content_type} onChange={e=>setTagDraft({...tagDraft,content_type:e.target.value})}><option value="post">Post</option><option value="live_room">LIVE room</option></select></label><label>Promotion type<select value={tagDraft.promotion_type} onChange={e=>setTagDraft({...tagDraft,promotion_type:e.target.value})}><option value="organic">Product mention</option><option value="affiliate">Affiliate promotion</option><option value="paid">Paid promotion</option></select></label><button disabled={busy}>Tag product with disclosure</button></form>
  </section>}
  {tab==='ads'&&<section className="phase14-panel"><h2>Advertising Centre</h2><p>Sponsored content must be approved and clearly labelled. Targeting is limited to non-sensitive campaign settings and adults only.</p>
   <form className="phase14-form" onSubmit={saveAdvertiser}><h3>Advertiser profile</h3><label>Business name<input required value={advertiserDraft.business_name} onChange={e=>setAdvertiserDraft({...advertiserDraft,business_name:e.target.value})}/></label><label>Business website (HTTPS)<input type="url" value={advertiserDraft.website_url} onChange={e=>setAdvertiserDraft({...advertiserDraft,website_url:e.target.value})}/></label><button disabled={busy}>Save advertiser profile</button></form>
   {advertiser&&<div className="phase14-note">Advertiser verification: <strong>{advertiser.verification_status}</strong></div>}
   <form className="phase14-form" onSubmit={submitCampaign}><h3>Create campaign</h3><label>Campaign name<input required value={campaignDraft.name} onChange={e=>setCampaignDraft({...campaignDraft,name:e.target.value})}/></label><label>Objective<select value={campaignDraft.objective} onChange={e=>setCampaignDraft({...campaignDraft,objective:e.target.value})}><option value="reach">Reach</option><option value="traffic">Traffic</option><option value="engagement">Engagement</option><option value="sales">Sales</option></select></label><div className="phase14-form-row"><label>Billing model<select value={campaignDraft.billing_model} onChange={e=>setCampaignDraft({...campaignDraft,billing_model:e.target.value})}><option value="cpm">CPM (per 1,000 impressions)</option><option value="cpc">CPC (per click)</option></select></label><label>Bid amount<input type="number" min="0.01" step="0.01" value={campaignDraft.bid_amount} onChange={e=>setCampaignDraft({...campaignDraft,bid_amount:e.target.value})}/></label><label>Daily budget<input type="number" min="1" step="0.01" value={campaignDraft.daily_budget} onChange={e=>setCampaignDraft({...campaignDraft,daily_budget:e.target.value})}/></label><label>Total budget<input type="number" min="1" step="0.01" value={campaignDraft.total_budget} onChange={e=>setCampaignDraft({...campaignDraft,total_budget:e.target.value})}/></label></div><label>Region (optional)<input value={campaignDraft.region} onChange={e=>setCampaignDraft({...campaignDraft,region:e.target.value})}/></label><label>Language (optional)<input value={campaignDraft.language} onChange={e=>setCampaignDraft({...campaignDraft,language:e.target.value})}/></label><button disabled={busy}>Submit campaign for review</button></form>
   {creativeDraft.campaign_id&&<form className="phase14-form" onSubmit={createCreative}><h3>Campaign creative</h3><label>Headline<input required value={creativeDraft.headline} onChange={e=>setCreativeDraft({...creativeDraft,headline:e.target.value})}/></label><label>Body<textarea value={creativeDraft.body} onChange={e=>setCreativeDraft({...creativeDraft,body:e.target.value})}/></label><label>Destination URL (HTTPS)<input type="url" value={creativeDraft.destination_url} onChange={e=>setCreativeDraft({...creativeDraft,destination_url:e.target.value})}/></label><label>Creative image or video<input type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm" onChange={e=>void uploadAdMedia(e.currentTarget.files?.[0]??null)}/></label>{creativeDraft.media_path&&<small>Media uploaded and ready to attach.</small>}<button disabled={busy}>Save creative</button></form>}
   <h3>Your campaigns</h3>{campaigns.map(c=><article className="phase14-order" key={c.id}><strong>{c.name}</strong><span className="phase14-status">{c.status}</span><span>{money(c.spend_amount,c.currency_code)} spent / {money(c.total_budget,c.currency_code)}</span><small>{campaignMetrics[c.id]?.impressions??0} impressions · {campaignMetrics[c.id]?.clicks??0} clicks · {campaignMetrics[c.id]?.conversions??0} conversions</small></article>)}
  </section>}
  </>}
  <footer className="phase14-footnote">Buyer payments are verified by PayPal before an order is marked paid. Seller payouts require a verified PayPal payout account and a recorded external payout reference. Sponsored promotions are labelled separately from organic product tags.</footer>
 </main>
}
