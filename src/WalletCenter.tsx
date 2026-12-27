import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import './wallet-center.css';

type RateRow={currency_code:string;coins_per_unit:number;minimum_amount:number;maximum_amount:number;enabled:boolean};
type CashBalance={currency_code:string;balance:number};
type GiftRow={id:string;gross_gift_coins:number;settlement_status:string;created_at:string};
type TransactionRow={id:string;transaction_type:string;amount:number;note:string|null;created_at:string};
type PendingExchange={id:string;amount:number;currency:string};
type Props={session:Session;onClose:()=>void;onOpenPayHarbor:()=>void};
const money=(amount:number,currency:string)=>{try{return new Intl.NumberFormat(undefined,{style:'currency',currency}).format(amount)}catch{return currency+' '+amount.toFixed(2)}};
const dateLabel=(value:string)=>{const date=new Date(value);return Number.isFinite(date.getTime())?date.toLocaleString():'Date unavailable'};

export default function TikoraWalletCenter({session,onClose,onOpenPayHarbor}:Props){
 const [coins,setCoins]=useState(0),[purchasedCoins,setPurchasedCoins]=useState(0),[promotionalCoins,setPromotionalCoins]=useState(0);
 const [cashBalances,setCashBalances]=useState<CashBalance[]>([]),[rates,setRates]=useState<RateRow[]>([]);
 const [giftActivity,setGiftActivity]=useState<GiftRow[]>([]),[transactions,setTransactions]=useState<TransactionRow[]>([]);
 const pendingExchangeStorageKey='tikora-wallet-pending-exchange:'+session.user.id;
 const [pendingExchange,setPendingExchange]=useState<PendingExchange|null>(()=>{try{const raw=window.localStorage.getItem(pendingExchangeStorageKey);if(!raw)return null;const parsed=JSON.parse(raw) as Partial<PendingExchange>;if(typeof parsed.id==='string'&&/^[0-9a-f-]{36}$/i.test(parsed.id)&&typeof parsed.amount==='number'&&Number.isFinite(parsed.amount)&&typeof parsed.currency==='string'&&/^[A-Z]{3}$/.test(parsed.currency))return parsed as PendingExchange}catch{}return null});
 const [currency,setCurrency]=useState(pendingExchange?.currency??'USD'),[amount,setAmount]=useState(pendingExchange?String(pendingExchange.amount):''),[loading,setLoading]=useState(true),[exchanging,setExchanging]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const load=useCallback(async()=>{
  if(!supabase){setLoading(false);setError('Wallet services are not configured.');return}
  setLoading(true);setError('');const db=supabase as any;
  const [wallet,accounts,rateRows,gifts,history]=await Promise.all([
   db.from('wallets').select('coins,purchased_coins,promotional_coins').eq('user_id',session.user.id).maybeSingle(),
   db.from('money_movement_accounts').select('currency_code').eq('user_id',session.user.id).eq('account_type','customer_liability').eq('account_status','open'),
   db.from('wallet_cash_exchange_settings').select('currency_code,coins_per_unit,minimum_amount,maximum_amount,enabled').eq('enabled',true).order('currency_code'),
   db.from('creator_gift_earnings').select('id,gross_gift_coins,settlement_status,created_at').eq('creator_id',session.user.id).order('created_at',{ascending:false}).limit(20),
   db.from('wallet_transactions').select('id,transaction_type,amount,note,created_at').eq('user_id',session.user.id).order('created_at',{ascending:false}).limit(8),
  ]);
  if(wallet.error)setError('Your coin balance could not be loaded. '+wallet.error.message);
  setCoins(Number(wallet.data?.coins??0));setPurchasedCoins(Number(wallet.data?.purchased_coins??0));setPromotionalCoins(Number(wallet.data?.promotional_coins??0));
  if(!accounts.error){
   const accountRows=(accounts.data??[]) as Array<{currency_code:string}>;const codes:string[]=Array.from(new Set<string>(accountRows.map(row=>String(row.currency_code).trim())));
   const balances=await Promise.all(codes.map(async(code:string)=>{const r=await db.rpc('money_movement_my_balance',{p_currency_code:code});return r.error?null:{currency_code:code,balance:Number(r.data??0)}}));
   setCashBalances(balances.filter(Boolean) as CashBalance[]);
  }else{setCashBalances([]);setError('Your settled cash accounts could not be loaded. '+accounts.error.message)}
  if(!rateRows.error){const active=(rateRows.data??[]) as RateRow[];setRates(active);if(!pendingExchange)setCurrency(current=>active.some(item=>item.currency_code.trim()===current)?current:(active[0]?.currency_code.trim()??'USD'))}
  else{setRates([]);setError(current=>current||'Exchange rates could not be loaded.')}
  if(gifts.error)setError(current=>current||'Creator gift activity is temporarily unavailable.');else setGiftActivity((gifts.data??[]) as GiftRow[]);
  if(history.error)setError(current=>current||'Wallet history is temporarily unavailable.');else setTransactions((history.data??[]) as TransactionRow[]);
  setLoading(false);
 },[session.user.id,pendingExchange]);
 useEffect(()=>{void load()},[load]);
 const rate=rates.find(item=>item.currency_code.trim()===currency);
 const availableCash=cashBalances.find(item=>item.currency_code===currency)?.balance??0;
 const numericAmount=Number(amount);
 const previewCoins=rate&&Number.isFinite(numericAmount)&&numericAmount>0?Math.floor(numericAmount*Number(rate.coins_per_unit)):0;
 const giftCoins=useMemo(()=>giftActivity.reduce((sum,item)=>sum+Number(item.gross_gift_coins||0),0),[giftActivity]);
 const waitingGiftCoins=giftActivity.filter(item=>!['settled','reversed'].includes(item.settlement_status)).reduce((sum,item)=>sum+Number(item.gross_gift_coins||0),0);
 async function exchange(event:FormEvent<HTMLFormElement>){
  event.preventDefault();if(!supabase)return;
  let request=pendingExchange;
  if(!request&&(!rate||!Number.isFinite(numericAmount)||numericAmount<Number(rate.minimum_amount)||numericAmount>Number(rate.maximum_amount)||Math.round(numericAmount*100)/100!==numericAmount||numericAmount>availableCash||previewCoins<=0)){setError('Enter an amount within the active limits and your available settled cash balance.');return}
  if(request&&(request.amount!==numericAmount||request.currency!==currency)){setError('A previous exchange may still be processing. Retry the same amount and currency to reconcile it before changing your request.');return}
  if(!request){request={id:crypto.randomUUID(),amount:numericAmount,currency};setPendingExchange(request);try{window.localStorage.setItem(pendingExchangeStorageKey,JSON.stringify(request))}catch{}}
  setExchanging(true);setError('');setNotice('');
  const {data,error:exchangeError}=await (supabase as any).rpc('wallet_exchange_cash_for_coins',{p_amount:request.amount,p_currency_code:request.currency,p_request_id:request.id});
  if(exchangeError||!data){
   // A database error rolls the transaction back; retain the key on an uncertain transport result.
   if(exchangeError?.code){setPendingExchange(null);try{window.localStorage.removeItem(pendingExchangeStorageKey)}catch{}}
   setError(exchangeError?.code?exchangeError.message:'The exchange result could not be confirmed. Retry the same amount and currency to reconcile the request safely.');
  }else{
   const result=Array.isArray(data)?data[0]:data;
   setPendingExchange(null);try{window.localStorage.removeItem(pendingExchangeStorageKey)}catch{}
   setNotice('Exchange completed: '+Number(result?.coins_credited??previewCoins).toLocaleString()+' coins added to your wallet.');
   setAmount('');await load();
  }
  setExchanging(false);
 }
 return <section className="tikora-wallet-page">
  <header className="tikora-wallet-header"><div><span className="tikora-wallet-eyebrow">TIKORA ACCOUNT SERVICES</span><h1>Tikora Wallet</h1><p>Your coins, settled cash, creator gift activity and exchange tools in one secure place.</p></div><div className="tikora-wallet-header-actions"><button type="button" className="tikora-wallet-secondary" onClick={()=>void load()} disabled={loading}>Refresh</button><button type="button" className="tikora-wallet-primary" onClick={onClose}>Back to Tikora</button></div></header>
  {error&&<p className="tikora-wallet-feedback is-error" role="alert">{error}</p>}{notice&&<p className="tikora-wallet-feedback is-success" role="status">{notice}</p>}
  <div className="tikora-wallet-summary-grid">
   <article className="tikora-wallet-card tikora-wallet-coin-card"><span>Available Tikora coins</span><strong>{loading?'—':coins.toLocaleString()}</strong><div className="tikora-wallet-buckets"><span>Purchased <b>{purchasedCoins.toLocaleString()}</b></span><span>Promotional <b>{promotionalCoins.toLocaleString()}</b></span></div><small>Coins are virtual platform credits. They are not cash and cannot be withdrawn.</small></article>
   <article className="tikora-wallet-card"><span>Settled cash balance</span>{loading?<strong>—</strong>:cashBalances.length?cashBalances.map(item=><strong className="tikora-wallet-cash-value" key={item.currency_code}>{money(item.balance,item.currency_code)}</strong>):<strong>{money(0,'USD')}</strong>}<small>Only cash posted to your authenticated double-entry ledger is shown. Pending payments are excluded.</small><button type="button" className="tikora-wallet-link" onClick={onOpenPayHarbor}>Open PayHarbor &amp; withdrawals →</button></article>
   <article className="tikora-wallet-card"><span>Creator gift activity</span><strong>{loading?'—':giftCoins.toLocaleString()+' coins'}</strong><small>{waitingGiftCoins.toLocaleString()} coins await settlement classification. Gift activity is not a cash balance.</small></article>
  </div>
  <div className="tikora-wallet-main-grid">
   <article className="tikora-wallet-panel"><div className="tikora-wallet-panel-heading"><div><h2>Exchange settled cash for coins</h2><p>One-way exchange using an owner-approved rate. The exchange debits settled cash and credits purchased coins atomically.</p></div><span className="tikora-wallet-badge">Cash → Coins</span></div>
    {!rates.length&&!pendingExchange?<div className="tikora-wallet-empty"><strong>Exchange is not available yet</strong><p>Tikora has not enabled an exchange rate for your account currencies. No rate or coin value is assumed.</p></div>:<form className="tikora-wallet-exchange-form" onSubmit={exchange}>
     <label>Currency<select value={currency} disabled={Boolean(pendingExchange)||exchanging} disabled={Boolean(pendingExchange)||exchanging} onChange={event=>{setCurrency(event.target.value);setAmount('')}}>{rates.map(item=><option key={item.currency_code} value={item.currency_code.trim()}>{item.currency_code.trim()}</option>)}</select></label>
     <label>Cash amount<input type="number" min={rate?.minimum_amount??0.01} max={rate?.maximum_amount??0} step="0.01" value={amount} disabled={Boolean(pendingExchange)||exchanging} disabled={Boolean(pendingExchange)||exchanging} onChange={event=>setAmount(event.target.value)} placeholder="0.00"/></label>
     <div className="tikora-wallet-rate"><span>Exchange rate</span><strong>{rate?Number(rate.coins_per_unit).toLocaleString(undefined,{maximumFractionDigits:6})+' coins per '+currency:'Unavailable'}</strong><span>Estimated coins</span><strong>{previewCoins.toLocaleString()}</strong><span>Available settled cash</span><strong>{money(availableCash,currency)}</strong>{rate&&<small>Minimum {money(Number(rate.minimum_amount),currency)} · Maximum {money(Number(rate.maximum_amount),currency)}</small>}</div>
     <button type="submit" className="tikora-wallet-primary" disabled={exchanging||loading||(!pendingExchange&&(!rate||!amount||numericAmount>availableCash||previewCoins<=0))}>{exchanging?'Exchanging…':pendingExchange?'Retry exchange':'Exchange cash for coins'}</button>
    </form>}
    {pendingExchange&&<p className="tikora-wallet-feedback" role="status">An exchange request is awaiting confirmation. Retry the same amount and currency to reconcile it safely.</p>}
    <p className="tikora-wallet-footnote">This conversion cannot be reversed into cash. Review the rate before confirming. No purchased or promotional coins are used as withdrawal funds.</p>
   </article>
   <article className="tikora-wallet-panel"><div className="tikora-wallet-panel-heading"><div><h2>Withdraw settled cash</h2><p>Open PayHarbor to manage a supported withdrawal destination and view payout status.</p></div></div><div className="tikora-wallet-withdraw"><div><strong>PayHarbor secure payouts</strong><span>Provider eligibility, identity checks, owner authorization, settled balance reservation and webhook confirmation apply.</span></div><button type="button" className="tikora-wallet-primary" onClick={onOpenPayHarbor}>Manage withdrawals</button></div><p className="tikora-wallet-footnote">Withdrawals are never sourced from Tikora Coins or unsettled gift activity. Payouts remain unavailable until the payment provider is configured, tested and verified.</p></article>
  </div>
  <div className="tikora-wallet-bottom-grid">
   <article className="tikora-wallet-panel"><div className="tikora-wallet-panel-heading"><div><h2>Recent coin transactions</h2><p>Your last eight wallet ledger records.</p></div></div>{transactions.length?<div className="tikora-wallet-table-wrap"><table><thead><tr><th>Type</th><th>Coins</th><th>Details</th><th>Date</th></tr></thead><tbody>{transactions.map(item=><tr key={item.id}><td>{item.transaction_type.replace(/_/g,' ')}</td><td>{Number(item.amount).toLocaleString()}</td><td>{item.note||'—'}</td><td>{dateLabel(item.created_at)}</td></tr>)}</tbody></table></div>:<p className="tikora-wallet-muted">No coin transactions found.</p>}</article>
   <article className="tikora-wallet-panel"><div className="tikora-wallet-panel-heading"><div><h2>Creator gift activity</h2><p>Gift coin history is tracked separately from cash earnings and payouts.</p></div></div>{giftActivity.length?<div className="tikora-wallet-table-wrap"><table><thead><tr><th>Gift coins</th><th>Status</th><th>Date</th></tr></thead><tbody>{giftActivity.map(item=><tr key={item.id}><td>{Number(item.gross_gift_coins).toLocaleString()}</td><td><span className="tikora-wallet-status">{item.settlement_status.replace(/_/g,' ')}</span></td><td>{dateLabel(item.created_at)}</td></tr>)}</tbody></table></div>:<p className="tikora-wallet-muted">No creator gift activity has been recorded yet.</p>}</article>
  </div>
 </section>;
}
