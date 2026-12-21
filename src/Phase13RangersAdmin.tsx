import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

type Application = { id: string; user_id: string; statement: string; status: string; created_at: string }
type Config = { enabled: boolean; eligibility_rules: unknown; responsibilities: unknown; progression_rules: unknown; reward_rules: unknown; rules_version: number; approved_at: string | null }

export default function Phase13RangersAdmin() {
 const [config,setConfig]=useState<Config|null>(null)
 const [applications,setApplications]=useState<Application[]>([])
 const [eligibility,setEligibility]=useState('{
  "minimum_account_age_days": null,
  "minimum_activity": null
}')
 const [responsibilities,setResponsibilities]=useState('[
  "Pending project owner approval"
]')
 const [progression,setProgression]=useState('[
  "Pending project owner approval"
]')
 const [rewards,setRewards]=useState('[
  "Pending project owner approval"
]')
 const [enabled,setEnabled]=useState(false)
 const [ownerApproved,setOwnerApproved]=useState(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')

 async function load(){
  if(!supabase)return
  const db=supabase as any
  const [c,a]=await Promise.all([
   db.rpc('tikora_admin_get_rangers_config'),
   db.rpc('tikora_admin_list_rangers_applications',{p_status:'pending'})
  ])
  if(c.error){setError(c.error.message);return}
  const row=c.data?.[0] as Config|undefined
  if(row){setConfig(row);setEnabled(row.enabled);setEligibility(JSON.stringify(row.eligibility_rules,null,2));setResponsibilities(JSON.stringify(row.responsibilities,null,2));setProgression(JSON.stringify(row.progression_rules,null,2));setRewards(JSON.stringify(row.reward_rules,null,2))}
  if(a.error)setError(a.error.message);else setApplications(a.data??[])
 }
 useEffect(()=>{void load()},[])
 async function publish(){
  if(!supabase)return
  if(!ownerApproved){setError('Obtain explicit project-owner approval of the Rangers rules before publishing.');return}
  let e:any,r:any,p:any,w:any
  try{e=JSON.parse(eligibility);r=JSON.parse(responsibilities);p=JSON.parse(progression);w=JSON.parse(rewards)}catch{setError('All four rule fields must contain valid JSON.');return}
  setBusy(true);setError('');setNotice('')
  const {error:rpcError}=await (supabase as any).rpc('tikora_admin_publish_rangers_rules',{p_enabled:enabled,p_eligibility:e,p_responsibilities:r,p_progression:p,p_rewards:w})
  setBusy(false)
  if(rpcError)setError(rpcError.message);else{setNotice('Rangers rules published and versioned.');setOwnerApproved(false);await load()}
 }
 async function review(id:string,approve:boolean){
  if(!supabase)return
  setBusy(true);setError('')
  const {error:rpcError}=await (supabase as any).rpc('tikora_admin_review_rangers',{p_application_id:id,p_approve:approve,p_role:'ranger',p_note:''})
  setBusy(false)
  if(rpcError)setError(rpcError.message);else{setNotice(approve?'Application approved.':'Application rejected.');await load()}
 }
 return <div className="admin-content">
  <div className="admin-section-title"><div><h2>Rangers programme</h2><p>Configure eligibility, responsibilities, progression and rewards. Rules remain inactive until project-owner approval.</p></div></div>
  {error&&<div className="admin-alert error" role="alert">{error}</div>}{notice&&<div className="admin-alert success" role="status">{notice}</div>}
  <div className="admin-note"><strong>Current status</strong><span>{config?.enabled?'Applications enabled':'Closed — awaiting project-owner approval'} · Rules version {config?.rules_version??'—'}</span></div>
  <label className="admin-field"><span>Eligibility rules (JSON)</span><textarea rows={5} value={eligibility} onChange={e=>setEligibility(e.target.value)}/></label>
  <label className="admin-field"><span>Responsibilities (JSON array)</span><textarea rows={5} value={responsibilities} onChange={e=>setResponsibilities(e.target.value)}/></label>
  <label className="admin-field"><span>Progression rules (JSON array)</span><textarea rows={5} value={progression} onChange={e=>setProgression(e.target.value)}/></label>
  <label className="admin-field"><span>Reward rules (JSON array)</span><textarea rows={5} value={rewards} onChange={e=>setRewards(e.target.value)}/></label>
  <label className="admin-field"><span><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enable applications after approval</span></label>
  <label className="admin-field"><span><input type="checkbox" checked={ownerApproved} onChange={e=>setOwnerApproved(e.target.checked)}/> I confirm the project owner has approved these exact Rangers rules</span></label>
  <button className="button button-primary" disabled={busy||!ownerApproved} onClick={()=>void publish()}>{busy?'Saving…':'Publish Rangers rules'}</button>
  <h3 style={{marginTop:28}}>Pending applications ({applications.length})</h3>
  {applications.map(app=><article className="admin-report" key={app.id}><p>{app.statement}</p><small>{app.user_id} · {new Date(app.created_at).toLocaleString()}</small><div className="admin-report-actions"><button disabled={busy} onClick={()=>void review(app.id,true)}>Approve as Ranger</button><button disabled={busy} onClick={()=>void review(app.id,false)}>Reject</button></div></article>)}
  {!applications.length&&<p className="admin-footnote">No pending Rangers applications.</p>}
 </div>
}
