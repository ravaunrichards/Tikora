import { useCallback, useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'

type Props = { session: Session | null; onNotify: (message: string) => void }
const categories = ['identity','creator','celebrity','business','brand','organisation']

export function VerificationMembershipCenter({session,onNotify}:Props) {
  const [category,setCategory]=useState('identity')
  const [statement,setStatement]=useState('')
  const [evidencePaths,setEvidencePaths]=useState<string[]>([])
  const [uploading,setUploading]=useState(false)
  const [legalName,setLegalName]=useState('')
  const [publicName,setPublicName]=useState('')
  const [website,setWebsite]=useState('')
  const [tier,setTier]=useState('starter')
  const [experience,setExperience]=useState('')
  const [channel,setChannel]=useState('')
  const [tiers,setTiers]=useState<Array<{tier_key:string;display_name:string;description:string}>>([])
  const [status,setStatus]=useState<Record<string,unknown>|null>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const load=useCallback(async()=>{
    if(!supabase||!session)return
    const [t,s]=await Promise.all([
      supabase.from('live_pro_tiers').select('tier_key,display_name,description').eq('active',true).order('sort_order'),
      supabase.rpc('get_my_phase8_status')
    ])
    if(t.error||s.error)setError((t.error||s.error)?.message||'Phase 8 migration is not installed.')
    else {setTiers(t.data||[]);setStatus(s.data as Record<string,unknown>)}
  },[session?.user.id])
  useEffect(()=>{void load()},[load])
  async function verify(e:FormEvent){
    e.preventDefault();if(!supabase||busy)return
    setBusy(true);setError('')
    const {error}=await supabase.rpc('submit_account_verification_application',{
      p_category:category,p_statement:statement,p_legal_name:legalName||null,p_public_name:publicName||null,p_website_url:website||null,p_evidence_object_paths:evidencePaths
    })
    if(error)setError(error.message);else{setStatement('');setEvidencePaths([]);onNotify('Verification application submitted.');await load()}
    setBusy(false)
  }
  async function apply(e:FormEvent){
    e.preventDefault();if(!supabase||busy)return
    setBusy(true);setError('')
    const {error}=await supabase.rpc('submit_live_pro_application',{p_requested_tier:tier,p_experience_summary:experience,p_channel_url:channel||null})
    if(error)setError(error.message);else{setExperience('');onNotify('LIVE PRO application submitted.');await load()}
    setBusy(false)
  }
  if(!session)return <div className="page-stack account-center-page"><section className="panel-card"><h2>Sign in required</h2></section></div>
  const apps=(status?.verification_applications as Array<Record<string,unknown>>)||[]
  const badges=(status?.verification_badges as Array<Record<string,unknown>>)||[]
  const proApps=(status?.live_pro_applications as Array<Record<string,unknown>>)||[]
  const membership=status?.live_pro_membership as Record<string,unknown>|null
  return <div className="page-stack account-center-page">
    <section className="panel-card"><span className="eyebrow">ACCOUNT VERIFICATION CENTRE</span><h2>Identity and public-presence verification</h2><p className="studio-muted">Independent verification is not a paid membership.</p>
      <p className="account-center-note">Active badges: {badges.map(b=>String(b.category)).join(', ')||'None'}</p>
      {apps.map(a=><p className="account-center-note" key={String(a.id)}>{String(a.category)}: {String(a.status)} {String(a.reviewer_note||'')}</p>)}
      <form className="account-center-form" onSubmit={verify}>
        <label className="field-label">Verification category</label><select className="text-field" value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select>
        <label className="field-label">Legal name / registered entity (reviewer-only)</label><input className="text-field" value={legalName} onChange={e=>setLegalName(e.target.value)} maxLength={200}/>
        <label className="field-label">Public name / brand</label><input className="text-field" value={publicName} onChange={e=>setPublicName(e.target.value)} maxLength={80}/>
        <label className="field-label">Official website</label><input className="text-field" type="url" value={website} onChange={e=>setWebsite(e.target.value)} placeholder="https://…"/>
        <label className="field-label">Supporting evidence (PDF, JPG, PNG or WebP; max 10 MB each)</label>
        <input className="text-field" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" multiple disabled={busy||uploading||evidencePaths.length>=20} onChange={async e=>{
          const files=Array.from(e.target.files||[]);e.target.value='';
          if(!supabase||!session||!files.length)return;
          if(evidencePaths.length+files.length>20){setError('You can attach up to 20 evidence files.');return}
          setUploading(true);setError('');
          const added:string[]=[];
          for(const file of files){
            if(file.size>10*1024*1024){setError(file.name+' exceeds the 10 MB limit.');continue}
            if(!['application/pdf','image/jpeg','image/png','image/webp'].includes(file.type)){setError(file.name+' has an unsupported file type.');continue}
            const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_').slice(-100);
            const path=session.user.id+'/'+crypto.randomUUID()+'-'+safeName;
            const {error:uploadError}=await supabase.storage.from('tikora-verification-evidence').upload(path,file,{contentType:file.type,upsert:false});
            if(uploadError)setError(uploadError.message);else added.push(path);
          }
          setEvidencePaths(current=>[...current,...added]);setUploading(false);
        }}/>
        {evidencePaths.map(path=><p className="account-center-note" key={path}>{path.split('/').pop()} <button type="button" disabled={busy||uploading} onClick={async()=>{if(!supabase)return;const {error:removeError}=await supabase.storage.from('tikora-verification-evidence').remove([path]);if(removeError)setError(removeError.message);else setEvidencePaths(current=>current.filter(item=>item!==path))}}>Remove</button></p>)}
        <label className="field-label">Application statement</label><textarea className="text-area" rows={4} required maxLength={2000} value={statement} onChange={e=>setStatement(e.target.value)}/>
        <button className="button button-primary" disabled={busy||uploading}>{uploading ? "Uploading evidence…" : "Apply for verification"}</button>
      </form>
    </section>
    <section className="panel-card"><span className="eyebrow">PROFESSIONAL BROADCASTER MEMBERSHIP</span><h2>LIVE PRO</h2><p className="studio-muted">LIVE PRO grants broadcaster features only. It never verifies identity.</p>
      {membership&&<p className="account-center-note">Membership: {String(membership.tier)} · {String(membership.status)} · Ends {membership.ends_at?new Date(String(membership.ends_at)).toLocaleDateString():'not scheduled'}</p>}
      {proApps.map(a=><p className="account-center-note" key={String(a.id)}>Application: {String(a.status)} · {String(a.requested_tier)} · {String(a.reviewer_note||'')}</p>)}
      <form className="account-center-form" onSubmit={apply}><label className="field-label">Membership level</label><select className="text-field" value={tier} onChange={e=>setTier(e.target.value)}>{tiers.map(t=><option key={t.tier_key} value={t.tier_key}>{t.display_name} — {t.description}</option>)}</select>
        <label className="field-label">Broadcasting experience</label><textarea className="text-area" rows={4} maxLength={3000} value={experience} onChange={e=>setExperience(e.target.value)}/>
        <label className="field-label">Channel URL (optional)</label><input className="text-field" type="url" value={channel} onChange={e=>setChannel(e.target.value)}/>
        <button className="button button-primary" disabled={busy||!tiers.length}>Apply for LIVE PRO</button>
      </form>
    </section>{error&&<p className="account-center-error" role="alert">{error}</p>}
  </div>
}

type Phase8AdminRpc = 'admin_review_account_verification' | 'admin_review_live_pro_application' | 'admin_review_account_verification_appeal' | 'admin_review_live_pro_appeal'

export function Phase8VerificationAdmin(){
  const [queues,setQueues]=useState<Record<string,Array<Record<string,unknown>>>>({})
  const [error,setError]=useState('');const [busy,setBusy]=useState(false)
  const [evidence,setEvidence]=useState<Record<string,Array<{path:string;signedUrl:string|null;error:string|null;expiresIn:number}>>>({})
  const load=useCallback(async()=>{if(!supabase)return;const {data,error}=await supabase.rpc('admin_list_phase8_applications');if(error)setError(error.message);else setQueues(data as Record<string,Array<Record<string,unknown>>>)},[])
  useEffect(()=>{void load()},[load])
  async function viewEvidence(applicationId:string){if(!supabase||busy)return;setBusy(true);setError('');const {data,error}=await supabase.functions.invoke('phase8-evidence-review',{body:{applicationId}});if(error)setError(error.message);else if(data?.error)setError(String(data.error));else setEvidence(current=>({...current,[applicationId]:(data?.files||[])}));setBusy(false)}
  async function act(name:Phase8AdminRpc,args:Record<string,unknown>){if(!supabase||busy)return;setBusy(true);setError('');const {error}=await supabase.rpc(name,args as never);if(error)setError(error.message);else await load();setBusy(false)}
  const list=(k:string)=>queues[k]||[]
  return <div className="admin-content"><div className="admin-section-title"><div><h2>Verification and LIVE PRO administration</h2><p>Independent queues and audited decisions.</p></div><button onClick={()=>void load()}>Refresh</button></div>
    {error&&<div className="admin-alert error" role="alert">{error}</div>}
    <h3>Verification applications</h3>{list('verification').map(a=><article className="panel-card" key={String(a.id)}><strong>{String(a.category)} · {String(a.user_id)}</strong><p>{String(a.statement||'')}</p><button disabled={busy} onClick={()=>void viewEvidence(String(a.id))}>View private evidence</button>{(evidence[String(a.id)]||[]).map(file=><p key={file.path}>{file.signedUrl?<a href={file.signedUrl} target="_blank" rel="noreferrer">{file.path.split('/').pop()} · secure link (5 min)</a>:String(file.error||'Evidence link unavailable')}</p>)}<button disabled={busy} onClick={()=>void act('admin_review_account_verification',{p_application_id:a.id,p_status:'approved'})}>Approve</button> <button disabled={busy} onClick={()=>void act('admin_review_account_verification',{p_application_id:a.id,p_status:'needs_information',p_reviewer_note:'Additional information required.'})}>Request information</button> <button disabled={busy} onClick={()=>void act('admin_review_account_verification',{p_application_id:a.id,p_status:'rejected',p_reviewer_note:'Application did not meet requirements.'})}>Reject</button></article>)}
    <h3>LIVE PRO applications</h3>{list('live_pro').map(a=><article className="panel-card" key={String(a.id)}><strong>{String(a.requested_tier)} · {String(a.user_id)}</strong><p>{String(a.experience_summary||'')}</p><button disabled={busy} onClick={()=>void act('admin_review_live_pro_application',{p_application_id:a.id,p_status:'approved',p_membership_days:365})}>Approve membership</button> <button disabled={busy} onClick={()=>void act('admin_review_live_pro_application',{p_application_id:a.id,p_status:'needs_information',p_reviewer_note:'Additional information required.'})}>Request information</button> <button disabled={busy} onClick={()=>void act('admin_review_live_pro_application',{p_application_id:a.id,p_status:'rejected',p_reviewer_note:'Application did not meet requirements.'})}>Reject</button></article>)}
    <h3>Appeals</h3>{list('verification_appeals').map(a=><article className="panel-card" key={String(a.id)}><strong>Verification appeal · {String(a.user_id)}</strong><p>{String(a.reason)}</p><button disabled={busy} onClick={()=>void act('admin_review_account_verification_appeal',{p_appeal_id:a.id,p_decision:'accepted'})}>Accept</button> <button disabled={busy} onClick={()=>void act('admin_review_account_verification_appeal',{p_appeal_id:a.id,p_decision:'denied'})}>Deny</button></article>)}
    {list('live_pro_appeals').map(a=><article className="panel-card" key={String(a.id)}><strong>LIVE PRO appeal · {String(a.user_id)}</strong><p>{String(a.reason)}</p><button disabled={busy} onClick={()=>void act('admin_review_live_pro_appeal',{p_appeal_id:a.id,p_decision:'accepted'})}>Accept</button> <button disabled={busy} onClick={()=>void act('admin_review_live_pro_appeal',{p_appeal_id:a.id,p_decision:'denied'})}>Deny</button></article>)}
  </div>
}
