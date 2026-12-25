import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createClient, type Session } from '@supabase/supabase-js'
import './style.css'

const OWNER_ID='607d1647-5198-4bd9-ad88-d4d7be021dd6'
const OWNER_EMAIL='ravaunrichards565@gmail.com'
const url=import.meta.env.VITE_SUPABASE_URL as string|undefined
const key=(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY) as string|undefined
const db=url&&key?createClient(url,key):null
const permissions=[
['accounts.profile.read','Accounts','Account profiles','Read permitted account profile summaries.'],
['moderation.case.read','Moderation','Moderation cases — view','View moderation cases.'],
['moderation.case.decide','Moderation','Moderation cases — decide','Submit moderation decisions.'],
['reports.case.read','Reports','Reports — view','View assigned reports.'],
['reports.case.update','Reports','Reports — update','Update report workflows.'],
['live.room.read','LIVE operations','LIVE rooms — view','View LIVE room operational state.'],
['live.room.moderate','LIVE operations','LIVE rooms — moderate','Moderate permitted LIVE rooms.'],
['verification.case.read','Verification','Verification — view','View verification cases.'],
['verification.case.review','Verification','Verification — review','Submit verification reviews.'],
['creator.profile.read','Creator support','Creator support','Read permitted creator profiles.'],
['wallet.transaction.read','Finance','Wallet transactions','Read wallet transaction summaries.'],
['payments.transaction.read','Finance','Payments','Read payment and reconciliation summaries.'],
['refund.case.propose','Finance','Refund proposals','Propose refunds through approved workflow.'],
['payout.case.read','Finance','Payout cases','Read payout case status.'],
['security.case.read','Security','Security cases — view','Read assigned security incidents.'],
['security.case.update','Security','Security cases — update','Update security incident workflows.'],
['infrastructure.health.read','Infrastructure','Service health','Read approved service health summaries.'],
['platform.config.read','Platform','Platform configuration','Read non-secret configuration summaries.'],
['audit.event.read','Audit','Audit events','Read redacted administrative audit events.']
] as const
type Org={id:string;name:string;member_count:number;created_at:string}
type Member={user_id:string;email:string;permissions:string[];is_active:boolean}
type Access={user_id:string;is_owner:boolean;organizations:{organization_id:string;organization_name:string;permissions:string[]}[];permissions:string[]}

export default function App(){
 const [session,setSession]=useState<Session|null>(null),[email,setEmail]=useState(''),[password,setPassword]=useState('')
 const [access,setAccess]=useState<Access|null>(null),[orgs,setOrgs]=useState<Org[]>([]),[selected,setSelected]=useState('')
 const [members,setMembers]=useState<Member[]>([]),[orgName,setOrgName]=useState(''),[memberEmail,setMemberEmail]=useState('')
 const [grants,setGrants]=useState<string[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const owner=Boolean(session&&session.user.id===OWNER_ID&&session.user.email?.toLowerCase()===OWNER_EMAIL)
 const chosen=orgs.find(o=>o.id===selected)
 const groups=useMemo(()=>permissions.reduce<Record<string,(typeof permissions)[number][]>>((a,p)=>{(a[p[1]]??=[]).push(p);return a},{}),[])
 useEffect(()=>{if(!db)return;void db.auth.getSession().then(({data})=>setSession(data.session));const {data}=db.auth.onAuthStateChange((_e,s)=>setSession(s));return()=>data.subscription.unsubscribe()},[])
 async function refresh(){
  if(!db||!session)return
  const {data,error:e}=await db.rpc('admin_portal_access_context');if(e)throw e;setAccess(data as Access)
  if(owner){const {data:rows,error:oe}=await db.rpc('admin_portal_list_organizations');if(oe)throw oe;const list=(rows??[]) as Org[];setOrgs(list);if(!selected&&list[0])setSelected(list[0].id)}
 }
 async function refreshMembers(id:string){if(!db||!owner||!id)return;const {data,error:e}=await db.rpc('admin_portal_list_members',{p_organization_id:id});if(e)throw e;setMembers((data??[]) as Member[])}
 useEffect(()=>{if(!session){setAccess(null);setOrgs([]);setMembers([]);return}void refresh().catch(e=>setError(e.message||'Access verification failed.'))},[session?.user.id])
 useEffect(()=>{if(selected&&owner)void refreshMembers(selected).catch(e=>setError(e.message||'Could not load members.'))},[selected,owner])
 async function action(fn:()=>Promise<void>,message:string){setBusy(true);setError('');setNotice('');try{await fn();setNotice(message)}catch(e){setError(e instanceof Error?e.message:'Request failed.')}finally{setBusy(false)}}
 async function signIn(e:FormEvent){e.preventDefault();if(!db)return;await action(async()=>{const {error}=await db!.auth.signInWithPassword({email:email.trim(),password});if(error)throw error},'Signed in.')}
 async function createOrg(e:FormEvent){e.preventDefault();if(!db)return;await action(async()=>{const {data,error}=await db!.rpc('admin_portal_create_organization',{p_name:orgName.trim()});if(error)throw error;setOrgName('');await refresh();if(data)setSelected(data as string)},'Organization created.')}
 async function saveMember(e:FormEvent){e.preventDefault();if(!db||!selected)return;await action(async()=>{const {error}=await db!.rpc('admin_portal_set_member',{p_organization_id:selected,p_email:memberEmail.trim(),p_permissions:grants,p_is_active:true});if(error)throw error;setMemberEmail('');setGrants([]);await refreshMembers(selected);await refresh()},'Staff permissions saved.')}
 async function revoke(m:Member){if(!db||!selected)return;await action(async()=>{const {error}=await db!.rpc('admin_portal_set_member',{p_organization_id:selected,p_email:m.email,p_permissions:[],p_is_active:false});if(error)throw error;await refreshMembers(selected)},'Staff access revoked.')}
 if(!db)return <main className="shell"><section className="panel"><h1>TIKORA Administrator</h1><p>Set the existing TIKORA Supabase URL and browser-safe publishable key on this static service.</p></section></main>
 if(!session)return <main className="login"><section className="login-card"><div className="mark">T</div><p className="eyebrow">SECURE ADMINISTRATION</p><h1>TIKORA Administrator</h1><p>Sign in with your existing TIKORA account. Access is verified by the shared backend.</p><form onSubmit={signIn}><label>Email<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button disabled={busy}>{busy?'Signing in…':'Sign in securely'}</button></form>{error&&<p className="error">{error}</p>}<small>Only the platform owner can grant portal access. Staff use existing TIKORA accounts.</small></section></main>
 return <main className="shell"><header><div className="brand"><span className="mark">T</span><div><b>TIKORA Administrator</b><small>Independent administration portal</small></div></div><div className="identity">{session.user.email}<button className="secondary" onClick={()=>void db.auth.signOut()}>Sign out</button></div></header>
 <section className="welcome"><div><p className="eyebrow">ACCESS CONTROL</p><h1>{owner?'Owner control centre':'Your assigned workspace'}</h1><p>{owner?'Create organizations and grant only the permissions each staff member needs.':'Your access is limited to departments and actions explicitly assigned by the owner.'}</p></div><span className="pill">{owner?'SUPER ADMIN · OWNER':'ORGANIZATION STAFF'}</span></section>
 {error&&<div className="alert error">{error}</div>}{notice&&<div className="alert success">{notice}</div>}
 {!access&&<section className="panel">Verifying access…</section>}
 {access&&!owner&&!access.organizations.length&&<section className="panel"><h2>Access not granted</h2><p>This account is not a member of an approved TIKORA Administrator organization.</p></section>}
 {access&&!owner&&access.organizations.length>0&&<><section className="panel"><h2>Organization membership</h2>{access.organizations.map(o=><div className="row" key={o.organization_id}><b>{o.organization_name}</b><span>{o.permissions.length} permission(s)</span></div>)}</section><section className="panel"><h2>My assigned permissions</h2><div className="cards">{permissions.filter(p=>access.permissions.includes(p[0])).map(p=><article key={p[0]}><small>{p[1]}</small><b>{p[2]}</b><p>{p[3]}</p><span className="pill">Granted</span></article>)}</div></section></>}
 {owner&&<><section className="panel"><div className="panel-head"><h2>Organizations</h2><span className="pill">{orgs.length} total</span></div><form className="inline" onSubmit={createOrg}><input value={orgName} onChange={e=>setOrgName(e.target.value)} placeholder="New organization name" minLength={2} maxLength={100} required/><button disabled={busy}>Create organization</button></form><div className="orgs">{orgs.map(o=><button key={o.id} className={selected===o.id?'org active':'org'} onClick={()=>setSelected(o.id)}><span><b>{o.name}</b><small>{new Date(o.created_at).toLocaleDateString()}</small></span><span>{o.member_count} staff</span></button>)}{!orgs.length&&<p>No organizations yet. Create one to begin.</p>}</div></section>
 {chosen&&<section className="panel"><div className="panel-head"><h2>{chosen.name} · Staff permissions</h2><span className="pill">{members.filter(m=>m.is_active).length} active</span></div><form onSubmit={saveMember} className="grant"><label>Existing TIKORA account email<input type="email" value={memberEmail} onChange={e=>setMemberEmail(e.target.value)} placeholder="staff@example.com" required/></label><p>Account must have signed in to TIKORA once. No password or secret is collected.</p><div className="groups">{Object.entries(groups).map(([department,items])=><fieldset key={department}><legend>{department}</legend>{items.map(p=><label className="check" key={p[0]}><input type="checkbox" checked={grants.includes(p[0])} onChange={e=>setGrants(old=>e.target.checked?[...old,p[0]]:old.filter(x=>x!==p[0]))}/><span><b>{p[2]}</b><small>{p[3]}</small></span></label>)}</fieldset>)}</div><button disabled={busy||!grants.length}>Grant selected permissions</button></form><h3>Organization members</h3>{members.map(m=><div className="member" key={m.user_id}><div><b>{m.email}</b><small>{m.is_active?m.permissions.length+' permission(s)':'Access revoked'}</small><div className="chips">{m.permissions.map(p=><span key={p}>{permissions.find(x=>x[0]===p)?.[2]??p}</span>)}</div></div>{m.is_active&&<button className="danger" disabled={busy} onClick={()=>void revoke(m)}>Revoke access</button>}</div>)}{!members.length&&<p>No staff assigned yet.</p>}</section>}</>}
 <footer>Protected by TIKORA authentication and server-side authorization. Browser visibility alone never grants access.</footer></main>
}
