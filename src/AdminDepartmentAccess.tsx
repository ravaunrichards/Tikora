import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

type Grant = {
  user_id: string
  email: string
  department: string
  department_role: string
  can_view: boolean
  can_manage: boolean
  created_at: string
}
const departments = [
  ['dashboard','Super Admin Dashboard'],['users','User Management'],['creators_businesses','Creator & Business Management'],
  ['content_moderation','Content Moderation'],['live_control','LIVE Control Centre'],['battles','Battle Management'],
  ['gifts_animation','Gifts & Animation Studio'],['financial','Financial Management'],['monetisation','Monetisation Management'],
  ['verification','Verification Centre'],['live_pro','LIVE PRO Management'],['social','Social Management'],
  ['gifters','Gifter Management'],['teams_rangers','Teams & Rangers'],['rankings_recommendations','Rankings & Recommendations'],
  ['reports_appeals','Reports & Appeals'],['security_fraud','Security & Fraud'],['notifications','Notifications & Announcements'],
  ['advertising_commerce','Advertising & Commerce'],['platform_configuration','Platform Configuration'],
  ['infrastructure','Infrastructure Monitoring'],['audit_reporting','Audit & Reporting'],
] as const
const roles = ['administrator','moderator','finance_staff','verification_reviewer','live_manager','support_personnel','analyst','operator']

export default function AdminDepartmentAccess() {
  const [grants,setGrants] = useState<Grant[]>([])
  const [email,setEmail] = useState('')
  const [department,setDepartment] = useState<string>('users')
  const [departmentRole,setDepartmentRole] = useState('moderator')
  const [canView,setCanView] = useState(true)
  const [canManage,setCanManage] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const load = useCallback(async () => {
    if (!supabase) return
    const {data,error:loadError} = await supabase.rpc('admin_list_department_access')
    if (loadError) { setError(loadError.message); return }
    setGrants((data ?? []) as Grant[])
  },[])
  useEffect(()=>{void load()},[load])
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy || !email.trim()) return
    setBusy(true);setError('');setNotice('')
    const {error:saveError} = await supabase.rpc('admin_set_department_access',{
      p_email:email.trim(),p_department:department,p_department_role:departmentRole,
      p_can_view:canView,p_can_manage:canManage,
    })
    if(saveError) setError(saveError.message)
    else {setNotice('Department access saved and recorded in the administrative audit log.');setEmail('');await load()}
    setBusy(false)
  }
  async function revoke(grant:Grant) {
    if(!supabase || busy || !window.confirm('Revoke '+grant.department+' access for '+grant.email+'?')) return
    setBusy(true);setError('');setNotice('')
    const {error:revokeError}=await supabase.rpc('admin_set_department_access',{
      p_email:grant.email,p_department:grant.department,p_department_role:'remove',
      p_can_view:false,p_can_manage:false,
    })
    if(revokeError) setError(revokeError.message)
    else {setNotice('Department access revoked and audited.');await load()}
    setBusy(false)
  }
  return <div className="admin-content">
    <div className="admin-section-title"><div><h2>Department access control</h2><p>Assign department-specific responsibilities to verified accounts. Super Admin approval is required for every grant or revocation.</p></div></div>
    {error&&<div className="admin-alert error" role="alert">{error}</div>}
    {notice&&<div className="admin-alert success" role="status">{notice}</div>}
    <form className="admin-role-form" onSubmit={save}>
      <label>Verified account email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="person@example.com"/></label>
      <label>Department<select value={department} onChange={e=>setDepartment(e.target.value)}>{departments.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <label>Department role<select value={departmentRole} onChange={e=>setDepartmentRole(e.target.value)}>{roles.map(role=><option key={role} value={role}>{role.replaceAll('_',' ')}</option>)}</select></label>
      <label className="admin-inline-check"><input type="checkbox" checked={canView} onChange={e=>{setCanView(e.target.checked);if(!e.target.checked)setCanManage(false)}}/> View department data</label>
      <label className="admin-inline-check"><input type="checkbox" checked={canManage} onChange={e=>{setCanManage(e.target.checked);if(e.target.checked)setCanView(true)}}/> Manage department operations</label>
      <button type="submit" disabled={busy||!email.trim()}>{busy?'Saving…':'Grant department access'}</button>
    </form>
    <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Account</th><th>Department</th><th>Role</th><th>View</th><th>Manage</th><th>Granted</th><th>Action</th></tr></thead><tbody>
      {grants.map(grant=><tr key={grant.user_id+':'+grant.department}><td>{grant.email}</td><td>{departments.find(([id])=>id===grant.department)?.[1]??grant.department}</td><td>{grant.department_role.replaceAll('_',' ')}</td><td>{grant.can_view?'Yes':'No'}</td><td>{grant.can_manage?'Yes':'No'}</td><td>{new Date(grant.created_at).toLocaleDateString()}</td><td><button type="button" className="admin-row-action" disabled={busy} onClick={()=>void revoke(grant)}>Revoke</button></td></tr>)}
      {!grants.length&&<tr><td colSpan={7}>No department-specific grants have been assigned.</td></tr>}
    </tbody></table></div>
    <p className="admin-footnote">This permission registry is enforced by the admin_check_department_access database function for department-aware backend operations. Existing legacy administrator RPCs retain their current administrator guard until migrated to their department-specific checks; a grant alone does not bypass the existing Admin Centre sign-in requirement.</p>
  </div>
}
