import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'
import './company-management.css'

type Department = { id: string; name: string; description: string; parent_department_id: string | null; active: boolean; employee_count: number }
type JobTitle = { id: string; department_id: string | null; department_name: string | null; title: string; level: string; description: string; permissions: string[]; active: boolean }
type Employee = { assignment_id: string; user_id: string; email: string; username: string | null; display_name: string | null; avatar_url: string | null; department_id: string; department_name: string; job_title_id: string; job_title: string; job_level: string; manager_user_id: string | null; manager_name: string | null; employment_status: string; started_on: string; notes: string; updated_at: string }
type Account = { user_id: string; email: string; username: string | null; display_name: string | null; avatar_url: string | null }
type Tab = 'overview' | 'employees' | 'departments' | 'job-titles'
const permissionOptions = [
  ['company.view', 'View company directory'],
  ['company.manage_employees', 'Manage employees'],
  ['company.manage_departments', 'Manage departments'],
  ['company.manage_job_titles', 'Manage job titles'],
  ['company.view_audit', 'View company audit history'],
  ['projects.manage', 'Manage company projects'],
  ['support.manage', 'Manage customer support'],
  ['finance.view', 'View finance reports'],
  ['marketing.manage', 'Manage marketing operations'],
  ['analytics.view', 'View company analytics'],
] as const
const levels = ['executive','director','manager','supervisor','team_lead','professional','associate','intern']
const emptyEmployee = { user_id: '', department_id: '', job_title_id: '', manager_user_id: '', employment_status: 'active', started_on: new Date().toISOString().slice(0,10), notes: '' }
const emptyDepartment = { id: '', name: '', description: '', parent_department_id: '' }
const emptyTitle = { id: '', department_id: '', title: '', level: 'professional', description: '', permissions: [] as string[] }

export default function CompanyManagement() {
  const db = supabase as any
  const [tab, setTab] = useState<Tab>('overview')
  const [departments, setDepartments] = useState<Department[]>([])
  const [jobTitles, setJobTitles] = useState<JobTitle[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [departmentForm, setDepartmentForm] = useState(emptyDepartment)
  const [titleForm, setTitleForm] = useState(emptyTitle)
  const [employeeForm, setEmployeeForm] = useState(emptyEmployee)
  const [accountSearch, setAccountSearch] = useState('')
  const [accountResults, setAccountResults] = useState<Account[]>([])
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [employeeSearch, setEmployeeSearch] = useState('')

  const load = useCallback(async () => {
    if (!db) { setLoading(false); return }
    setLoading(true); setError('')
    const [d,j,e] = await Promise.all([
      db.rpc('company_list_departments'), db.rpc('company_list_job_titles'), db.rpc('company_list_employees'),
    ])
    const failure = d.error || j.error || e.error
    if (failure) setError(failure.message)
    if (!d.error) setDepartments((d.data || []) as Department[])
    if (!j.error) setJobTitles((j.data || []) as JobTitle[])
    if (!e.error) setEmployees((e.data || []) as Employee[])
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const activeEmployees = employees.filter(e => e.employment_status === 'active')
  const filteredEmployees = useMemo(() => employees.filter(e => [e.display_name,e.username,e.email,e.department_name,e.job_title].join(' ').toLowerCase().includes(employeeSearch.toLowerCase())), [employees,employeeSearch])
  const availableTitles = jobTitles.filter(j => j.active && (!employeeForm.department_id || !j.department_id || j.department_id === employeeForm.department_id))
  const managers = activeEmployees.filter(e => e.user_id !== employeeForm.user_id)

  async function save(action: () => Promise<any>, success: string) {
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await action()
      if (result.error) throw new Error(result.error.message)
      setNotice(success)
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The company management action failed.') }
    finally { setBusy(false) }
  }
  async function searchAccounts(event: FormEvent) {
    event.preventDefault()
    if (accountSearch.trim().length < 2) return
    const result = await db.rpc('company_search_users',{p_search:accountSearch.trim()})
    if (result.error) { setError(result.error.message); return }
    setAccountResults((result.data || []) as Account[])
  }
  async function submitDepartment(event: FormEvent) {
    event.preventDefault()
    await save(() => db.rpc('company_save_department',{p_id:departmentForm.id || null,p_name:departmentForm.name,p_description:departmentForm.description,p_parent_department_id:departmentForm.parent_department_id || null}),departmentForm.id ? 'Department updated.' : 'Department created.')
    setDepartmentForm(emptyDepartment)
  }
  async function submitTitle(event: FormEvent) {
    event.preventDefault()
    await save(() => db.rpc('company_save_job_title',{p_id:titleForm.id || null,p_department_id:titleForm.department_id || null,p_title:titleForm.title,p_level:titleForm.level,p_description:titleForm.description,p_permissions:titleForm.permissions}),titleForm.id ? 'Job title updated.' : 'Job title created.')
    setTitleForm(emptyTitle)
  }
  async function submitEmployee(event: FormEvent) {
    event.preventDefault()
    if (!selectedAccount && !editingEmployee) { setError('Search for and select an existing Tikora account first.'); return }
    const userId = selectedAccount?.user_id || editingEmployee?.user_id
    if (!userId) return
    await save(() => db.rpc('company_assign_employee',{p_user_id:userId,p_department_id:employeeForm.department_id,p_job_title_id:employeeForm.job_title_id,p_manager_user_id:employeeForm.manager_user_id || null,p_employment_status:employeeForm.employment_status,p_started_on:employeeForm.started_on,p_notes:employeeForm.notes}),editingEmployee ? 'Employee assignment updated.' : 'Employee added to Tikora.')
    setEmployeeForm(emptyEmployee); setSelectedAccount(null); setEditingEmployee(null); setAccountSearch(''); setAccountResults([])
  }
  function editEmployee(employee: Employee) {
    setEditingEmployee(employee); setSelectedAccount(null)
    setEmployeeForm({user_id:employee.user_id,department_id:employee.department_id,job_title_id:employee.job_title_id,manager_user_id:employee.manager_user_id || '',employment_status:employee.employment_status,started_on:employee.started_on,notes:employee.notes || ''})
  }
  function editDepartment(department: Department) {
    setDepartmentForm({id:department.id,name:department.name,description:department.description,parent_department_id:department.parent_department_id || ''})
    setTab('departments')
  }
  function editTitle(title: JobTitle) {
    setTitleForm({id:title.id,department_id:title.department_id || '',title:title.title,level:title.level,description:title.description,permissions:title.permissions || []})
    setTab('job-titles')
  }
  const employeeByDepartment = departments.map(d => ({...d, employees:employees.filter(e => e.department_id === d.id && e.employment_status !== 'terminated')}))

  return <section className="company-management">
    <header className="company-heading"><div><span className="company-eyebrow">TIKORA • PEOPLE & ORGANISATION</span><h2>Company Management</h2><p>Manage your workforce, reporting structure, departments and job-based access.</p></div><button className="company-secondary" onClick={() => void load()} disabled={busy}>↻ Refresh</button></header>
    <nav className="company-tabs" aria-label="Company management sections">{([{id:'overview',label:'Overview'},{id:'employees',label:'Employees'},{id:'departments',label:'Departments'},{id:'job-titles',label:'Job titles & permissions'}] as const).map(item=><button key={item.id} className={tab===item.id?'active':''} onClick={()=>setTab(item.id)}>{item.label}</button>)}</nav>
    {error && <div className="company-alert error" role="alert">{error}</div>}{notice && <div className="company-alert success" role="status">{notice}</div>}
    {loading && <div className="company-empty">Loading company directory…</div>}
    {!loading && tab==='overview' && <>
      <div className="company-stats"><article><span>Departments</span><strong>{departments.filter(d=>d.active).length}</strong></article><article><span>Employees</span><strong>{activeEmployees.length}</strong></article><article><span>Job titles</span><strong>{jobTitles.filter(j=>j.active).length}</strong></article><article><span>On leave</span><strong>{employees.filter(e=>e.employment_status==='on_leave').length}</strong></article></div>
      <section className="company-panel"><div className="company-panel-title"><div><h3>Organisational hierarchy</h3><p>Current department leadership and employee reporting lines.</p></div></div>
        <div className="company-org-tree"><article className="company-org-root"><strong>Tikora</strong><span>Company organisation</span></article>
          <div className="company-org-branches">{employeeByDepartment.filter(d=>d.active).map(department=><article className="company-org-department" key={department.id}><header><strong>{department.name}</strong><span>{department.employees.length} employees</span></header><div className="company-org-people">{department.employees.map(employee=><div className={'company-org-person '+(employee.job_level==='director'||employee.job_level==='manager'||employee.job_level==='executive'?'leader':'')} key={employee.assignment_id}><strong>{employee.display_name||employee.username||employee.email}</strong><span>{employee.job_title}</span>{employee.manager_name&&<small>Reports to {employee.manager_name}</small>}</div>)}{!department.employees.length&&<small className="company-muted">No employees assigned yet.</small>}</div></article>)}</div>
        </div>
      </section>
    </>}
    {tab==='employees' && <div className="company-layout">
      <section className="company-panel"><div className="company-panel-title"><div><h3>{editingEmployee?'Update employee assignment':'Add an employee'}</h3><p>Assign an existing Tikora account to a department and job title.</p></div></div>
        {!editingEmployee && <><form className="company-search" onSubmit={searchAccounts}><input value={accountSearch} onChange={e=>setAccountSearch(e.target.value)} placeholder="Search username, name or email" minLength={2}/><button type="submit" disabled={busy}>Find account</button></form>{accountResults.length>0&&<div className="company-account-results">{accountResults.map(account=><button type="button" key={account.user_id} className={selectedAccount?.user_id===account.user_id?'selected':''} onClick={()=>setSelectedAccount(account)}><strong>{account.display_name||account.username||'Tikora member'}</strong><span>{account.email} · @{account.username||'—'}</span></button>)}</div>}{selectedAccount&&<p className="company-selected">Selected: {selectedAccount.display_name||selectedAccount.username} ({selectedAccount.email})</p>}</>}
        {editingEmployee&&<p className="company-selected">Editing: {editingEmployee.display_name||editingEmployee.username} ({editingEmployee.email})</p>}
        <form className="company-form" onSubmit={submitEmployee}>
          <label>Department<select required value={employeeForm.department_id} onChange={e=>setEmployeeForm({...employeeForm,department_id:e.target.value,job_title_id:''})}><option value="">Select department</option>{departments.filter(d=>d.active).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
          <label>Job title<select required value={employeeForm.job_title_id} onChange={e=>setEmployeeForm({...employeeForm,job_title_id:e.target.value})}><option value="">Select job title</option>{availableTitles.map(j=><option key={j.id} value={j.id}>{j.title} · {j.level.replace('_',' ')}</option>)}</select></label>
          <label>Reports to<select value={employeeForm.manager_user_id} onChange={e=>setEmployeeForm({...employeeForm,manager_user_id:e.target.value})}><option value="">No direct manager</option>{managers.map(m=><option key={m.user_id} value={m.user_id}>{m.display_name||m.username||m.email} · {m.job_title}</option>)}</select></label>
          <label>Employment status<select value={employeeForm.employment_status} onChange={e=>setEmployeeForm({...employeeForm,employment_status:e.target.value})}><option value="active">Active</option><option value="on_leave">On leave</option><option value="suspended">Suspended</option><option value="terminated">Terminated</option></select></label>
          <label>Start date<input type="date" value={employeeForm.started_on} onChange={e=>setEmployeeForm({...employeeForm,started_on:e.target.value})}/></label>
          <label className="company-full">Internal notes<textarea rows={3} maxLength={2000} value={employeeForm.notes} onChange={e=>setEmployeeForm({...employeeForm,notes:e.target.value})}/></label>
          <div className="company-form-actions"><button type="submit" disabled={busy||(!selectedAccount&&!editingEmployee)||!employeeForm.department_id||!employeeForm.job_title_id}>{editingEmployee?'Save changes':'Add employee'}</button>{editingEmployee&&<button type="button" className="company-secondary" onClick={()=>{setEditingEmployee(null);setEmployeeForm(emptyEmployee)}}>Cancel</button>}</div>
        </form>
      </section>
      <section className="company-panel"><div className="company-panel-title"><div><h3>Employee directory</h3><p>{employees.length} company assignments</p></div></div><input className="company-filter" value={employeeSearch} onChange={e=>setEmployeeSearch(e.target.value)} placeholder="Filter employees"/><div className="company-employee-list">{filteredEmployees.map(employee=><article key={employee.assignment_id}><div><strong>{employee.display_name||employee.username||employee.email}</strong><span>{employee.job_title} · {employee.department_name}</span><small>{employee.email} · {employee.employment_status.replace('_',' ')}</small></div><button className="company-secondary" onClick={()=>editEmployee(employee)}>Edit</button>{employee.employment_status!=='terminated'&&<button className="company-danger" disabled={busy} onClick={()=>{if(window.confirm('Mark this employee as terminated? This will remove their direct reports.'))void save(()=>db.rpc('company_remove_employee',{p_assignment_id:employee.assignment_id}),'Employee marked as terminated.')}}>Terminate</button>}</article>)}{!filteredEmployees.length&&<p className="company-muted">No employees match this filter.</p>}</div></section>
    </div>}
    {tab==='departments' && <div className="company-layout">
      <section className="company-panel"><div className="company-panel-title"><div><h3>{departmentForm.id?'Edit department':'Create department'}</h3><p>Create departments and optional parent divisions.</p></div></div><form className="company-form" onSubmit={submitDepartment}><label>Department name<input required minLength={2} maxLength={100} value={departmentForm.name} onChange={e=>setDepartmentForm({...departmentForm,name:e.target.value})}/></label><label>Parent department<select value={departmentForm.parent_department_id} onChange={e=>setDepartmentForm({...departmentForm,parent_department_id:e.target.value})}><option value="">No parent</option>{departments.filter(d=>d.active&&d.id!==departmentForm.id).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label className="company-full">Description<textarea rows={3} maxLength={1000} value={departmentForm.description} onChange={e=>setDepartmentForm({...departmentForm,description:e.target.value})}/></label><div className="company-form-actions"><button type="submit" disabled={busy}>{departmentForm.id?'Save department':'Create department'}</button><button type="button" className="company-secondary" onClick={()=>setDepartmentForm(emptyDepartment)}>Clear</button></div></form></section>
      <section className="company-panel"><div className="company-panel-title"><div><h3>Departments</h3><p>Manage the company structure.</p></div></div><div className="company-employee-list">{departments.map(d=><article key={d.id}><div><strong>{d.name}</strong><span>{d.employee_count} employees{d.parent_department_id?' · Sub-department':''}</span><small>{d.description||'No description'} · {d.active?'Active':'Archived'}</small></div><button className="company-secondary" onClick={()=>setDepartmentForm({id:d.id,name:d.name,description:d.description,parent_department_id:d.parent_department_id||''})}>Edit</button><button className={d.active?'company-danger':'company-secondary'} disabled={busy} onClick={()=>void save(()=>db.rpc('company_set_department_active',{p_id:d.id,p_active:!d.active}),d.active?'Department archived.':'Department reactivated.')}>{d.active?'Archive':'Reactivate'}</button></article>)}{!departments.length&&<p className="company-muted">No departments created yet.</p>}</div></section>
    </div>}
    {tab==='job-titles' && <div className="company-layout">
      <section className="company-panel"><div className="company-panel-title"><div><h3>{titleForm.id?'Edit job title':'Create job title'}</h3><p>Define position levels and the permissions attached to each role.</p></div></div><form className="company-form" onSubmit={submitTitle}><label>Job title<input required minLength={2} maxLength={100} value={titleForm.title} onChange={e=>setTitleForm({...titleForm,title:e.target.value})}/></label><label>Department<select value={titleForm.department_id} onChange={e=>setTitleForm({...titleForm,department_id:e.target.value})}><option value="">Company-wide title</option>{departments.filter(d=>d.active).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label><label>Management level<select value={titleForm.level} onChange={e=>setTitleForm({...titleForm,level:e.target.value})}>{levels.map(level=><option key={level} value={level}>{level.replace('_',' ').replace(/\b\w/g,c=>c.toUpperCase())}</option>)}</select></label><label className="company-full">Role description<textarea rows={3} maxLength={1000} value={titleForm.description} onChange={e=>setTitleForm({...titleForm,description:e.target.value})}/></label><fieldset className="company-permissions"><legend>Position permissions</legend>{permissionOptions.map(([key,label])=><label key={key}><input type="checkbox" checked={titleForm.permissions.includes(key)} onChange={e=>setTitleForm({...titleForm,permissions:e.target.checked?[...titleForm.permissions,key]:titleForm.permissions.filter(p=>p!==key)})}/><span><strong>{label}</strong><small>{key}</small></span></label>)}</fieldset><div className="company-form-actions"><button type="submit" disabled={busy}>{titleForm.id?'Save job title':'Create job title'}</button><button type="button" className="company-secondary" onClick={()=>setTitleForm(emptyTitle)}>Clear</button></div></form></section>
      <section className="company-panel"><div className="company-panel-title"><div><h3>Job titles & permissions</h3><p>Permissions here are company-level capabilities, not platform administrator grants.</p></div></div><div className="company-employee-list">{jobTitles.map(j=><article key={j.id}><div><strong>{j.title}</strong><span>{j.department_name||'Company-wide'} · {j.level.replace('_',' ')}</span><small>{j.permissions.length} assigned permissions · {j.active?'Active':'Inactive'}</small></div><button className="company-secondary" onClick={()=>editTitle(j)}>Edit</button></article>)}{!jobTitles.length&&<p className="company-muted">Create job titles to start assigning employees.</p>}</div></section>
    </div>}
    <p className="company-footnote">Company permissions are separate from Tikora platform administrator access. Employee assignments never grant Super Admin or platform administrator privileges. All changes are recorded in the existing Tikora administrator audit log.</p>
  </section>
}
