import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

type Lead = {
  id: string; user_id: string; product_key: string; product_category: string; product_name: string;
  customer_name: string; email: string; phone: string; country_code: string; message: string;
  status: string; assigned_to: string | null; admin_notes: string; consent_to_contact: boolean;
  created_at: string; updated_at: string;
};
type Props = { db: SupabaseClient | null };
const statuses = ['new','contacted','qualified','application_started','converted','closed'];

export default function FinancialInterestLeads({ db }: Props) {
  const [rows,setRows]=useState<Lead[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [query,setQuery]=useState('');
  const [status,setStatus]=useState('all');
  const [saving,setSaving]=useState<string|null>(null);
  const [notes,setNotes]=useState<Record<string,string>>({});

  const load=useCallback(async()=>{
    if(!db){setError('The secure administration database connection is unavailable.');setLoading(false);return}
    setLoading(true);setError('');
    const {data,error:loadError}=await db.from('tikora_financial_interest_leads')
      .select('id,user_id,product_key,product_category,product_name,customer_name,email,phone,country_code,message,status,assigned_to,admin_notes,consent_to_contact,created_at,updated_at')
      .order('created_at',{ascending:false}).limit(500);
    if(loadError){setError('Financial interest enquiries could not be loaded. '+loadError.message);setRows([])}
    else {const next=(data??[]) as Lead[];setRows(next);setNotes(Object.fromEntries(next.map(row=>[row.id,row.admin_notes||''])))}
    setLoading(false);
  },[db]);

  useEffect(()=>{void load()},[load]);
  useEffect(()=>{if(!db)return;const channel=db.channel('tikora-financial-interest-leads-admin').on('postgres_changes',{event:'*',schema:'public',table:'tikora_financial_interest_leads'},()=>{void load()}).subscribe();return()=>{void db.removeChannel(channel)}},[db,load]);
  const filtered=useMemo(()=>rows.filter(row=>{
    const q=query.trim().toLowerCase();
    const matchesStatus=status==='all'||row.status===status;
    const matchesQuery=!q||[row.customer_name,row.email,row.phone,row.product_name,row.product_key,row.user_id].some(value=>String(value??'').toLowerCase().includes(q));
    return matchesStatus&&matchesQuery;
  }),[rows,query,status]);

  async function updateLead(row:Lead,patch:Partial<Pick<Lead,'status'|'admin_notes'>>) {
    if(!db)return;setSaving(row.id);setError('');
    const {error:updateError}=await db.from('tikora_financial_interest_leads').update(patch).eq('id',row.id);
    if(updateError)setError('The enquiry could not be updated. '+updateError.message);
    else await load();
    setSaving(null);
  }

  const counts=statuses.reduce((acc,key)=>({...acc,[key]:rows.filter(row=>row.status===key).length}),{} as Record<string,number>);
  return <section className="panel">
    <div className="section-head"><div><div className="eyebrow">CUSTOMER RELATIONSHIP MANAGEMENT</div><h2>TIKORA Financial · Customer Interest</h2><p>Product enquiries submitted with explicit consent. Access is limited by database administrator policy.</p></div><span className="tag">{rows.length} enquiries</span></div>
    <div className="stat-grid">{['new','contacted','qualified','application_started','converted','closed'].map(key=><div className="stat" key={key}><small>{key.replaceAll('_',' ')}</small><b>{counts[key]||0}</b></div>)}</div>
    <div className="toolbar"><input className="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, email, phone or product"/><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">All statuses</option>{statuses.map(key=><option key={key} value={key}>{key.replaceAll('_',' ')}</option>)}</select><button className="mini" onClick={()=>void load()} disabled={loading}>Refresh</button></div>
    {error&&<p className="hint" role="alert">{error}</p>}
    {loading?<p className="empty">Loading customer enquiries…</p>:filtered.length===0?<p className="empty">No matching enquiries.</p>:<div className="table-wrap"><table><thead><tr><th>Customer</th><th>Product</th><th>Contact</th><th>Submitted</th><th>Status</th><th>Administrator notes</th></tr></thead><tbody>
      {filtered.map(row=><tr key={row.id}>
        <td><b>{row.customer_name}</b><small>{row.country_code} · User {row.user_id.slice(0,8)}</small><small>Contact consent: {row.consent_to_contact?'Yes':'No'}</small></td>
        <td><b>{row.product_name}</b><small>{row.product_category} · {row.product_key}</small>{row.message&&<small>{row.message}</small>}</td>
        <td><a href={'mailto:'+row.email}>{row.email}</a><small><a href={'tel:'+row.phone}>{row.phone}</a></small></td>
        <td>{new Date(row.created_at).toLocaleString()}</td>
        <td><select value={row.status} disabled={saving===row.id} onChange={e=>void updateLead(row,{status:e.target.value})}>{statuses.map(key=><option key={key} value={key}>{key.replaceAll('_',' ')}</option>)}</select></td>
        <td><textarea rows={2} value={notes[row.id]??''} maxLength={4000} onChange={e=>setNotes(current=>({...current,[row.id]:e.target.value}))}/><button className="mini" disabled={saving===row.id||notes[row.id]===row.admin_notes} onClick={()=>void updateLead(row,{admin_notes:notes[row.id]??''})}>Save note</button></td>
      </tr>)}
    </tbody></table></div>}
    <p className="hint">Do not request TRNs, bank credentials, full card numbers, CVVs, identity documents or medical records in this initial interest queue. Collect regulated application data only through approved secure provider workflows.</p>
  </section>;
}
