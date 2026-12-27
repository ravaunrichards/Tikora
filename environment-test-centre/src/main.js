import { createClient } from '@supabase/supabase-js'
import './style.css'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  || import.meta.env.VITE_SUPABASE_PUBLISHABLE_API_KEY
  || import.meta.env.VITE_SUPABASE_ANON_KEY
const supabase = SUPABASE_URL && SUPABASE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null

const app = document.querySelector('#app')
const state = { session: null, provider: null, system: null, busy: false, filter: '', lastRun: null, recovery: null, recoveryBusy: false }
const esc = (s='') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const statusPill = (s) => {
  const v = String(s || 'not_tested').toLowerCase().replaceAll(' ', '_')
  const label = ({passed:'PASS',connected:'PASS',failed:'FAIL',warning:'WARNING',missing:'MISSING',not_tested:'NOT TESTED',configured:'CONFIGURED'}[v] || v.toUpperCase())
  return '<span class="pill '+v+'">'+label+'</span>'
}
const groups = [
  {name:'Supabase', keys:['VITE_SUPABASE_URL','VITE_SUPABASE_PUBLISHABLE_KEY','VITE_SUPABASE_PUBLISHABLE_API_KEY','SUPABASE_URL','SUPABASE_ANON_KEY','SUPABASE_SERVICE_ROLE_KEY','SUPABASE_ACCESS_TOKEN']},
  {name:'LiveKit', keys:['LIVEKIT_URL','LIVEKIT_API_KEY','LIVEKIT_API_SECRET','VITE_LIVEKIT_URL','LIVEKIT_EGRESS_S3_ACCESS_KEY','LIVEKIT_EGRESS_S3_SECRET','LIVEKIT_EGRESS_S3_BUCKET','LIVEKIT_EGRESS_S3_ENDPOINT','LIVEKIT_EGRESS_S3_REGION','LIVEKIT_RECORDING_WEBHOOK_URL']},
  {name:'PayPal', keys:['PAYPAL_SANDBOX_CLIENT_ID','PAYPAL_SANDBOX_CLIENT_SECRET','PAYPAL_SANDBOX_API_BASE','PAYPAL_SANDBOX_WEBHOOK_ID','PAYPAL_LIVE_CLIENT_ID','PAYPAL_LIVE_CLIENT_SECRET','PAYPAL_LIVE_API_BASE','PAYPAL_LIVE_WEBHOOK_ID']},
  {name:'Render & deployment', keys:['RENDER_API_KEY','RENDER_SERVICE_IDS_JSON','TIKORA_SHARED_SERVICE_TOKEN','SERVICE_NAME','SERVICE_ROLE']},
  {name:'TIKORA services', keys:['API_BASE_URL','CORS_ORIGINS','IDENTITY_SERVICE_URL','SOCIAL_SERVICE_URL','LIVE_SERVICE_URL','MESSAGING_SERVICE_URL','MEDIA_SERVICE_URL','COMMERCE_SERVICE_URL','NOTIFICATIONS_SERVICE_URL','MODERATION_SERVICE_URL','ADMIN_SERVICE_URL']}
]
function keyStatus(key) {
  const p = state.provider?.providers || {}
  const sys = state.system?.checks || []
  if (key.startsWith('VITE_SUPABASE_')) return state.session ? 'passed' : 'not_tested'
  if (key === 'SUPABASE_URL' || key === 'SUPABASE_ANON_KEY' || key === 'SUPABASE_SERVICE_ROLE_KEY') {
    const c = sys.find(x => x.key === 'supabase_database')
    return c?.status === 'passed' ? 'passed' : c?.status || 'not_tested'
  }
  if (key === 'LIVEKIT_URL' || key === 'LIVEKIT_API_KEY' || key === 'LIVEKIT_API_SECRET') {
    const c = p.livekit || sys.find(x => x.key === 'livekit_control_plane')
    if (!c) return 'not_tested'
    return c.connected === true || c.status === 'passed' ? 'passed' : c.configured === false || c.status === 'warning' ? 'missing' : 'failed'
  }
  if (key.startsWith('LIVEKIT_') || key === 'VITE_LIVEKIT_URL') {
    const services = state.provider?.renderInventory?.services || []
    return services.some(service => (service.keyNames || []).includes(key)) ? 'configured' : 'not_tested'
  }
  if (key.startsWith('PAYPAL_SANDBOX_')) {
    const c = p.paypalSandbox
    if (!c) return 'not_tested'
    if (key.includes('WEBHOOK')) return c.webhookRegistered ? 'passed' : c.webhookIdConfigured ? 'failed' : 'missing'
    if (key.includes('API_BASE')) return c.configured ? 'passed' : 'failed'
    return c.oauthConnected ? 'passed' : c.configured ? 'failed' : 'missing'
  }
  if (key.startsWith('PAYPAL_LIVE_')) {
    const c = p.paypalLive
    if (!c) return 'not_tested'
    if (key.includes('WEBHOOK')) return c.webhookRegistered ? 'passed' : c.webhookIdConfigured ? 'failed' : 'missing'
    if (key.includes('API_BASE')) return c.configured ? 'passed' : 'failed'
    return c.oauthConnected ? 'passed' : c.configured ? 'failed' : 'missing'
  }
  if (key === 'RENDER_API_KEY') {
    const c = p.render || sys.find(x => x.key === 'render_api_and_health')
    return c?.connected === true || c?.status === 'passed' ? 'passed' : c?.configured === false || c?.status === 'warning' ? 'missing' : c ? 'failed' : 'not_tested'
  }
  const inventoryServices = state.provider?.renderInventory?.services || []
  if (inventoryServices.some(service => (service.keyNames || []).includes(key))) return 'configured'
  return 'not_tested'
}
function render() {
  const filtered = groups.map(g => ({...g, keys:g.keys.filter(k => k.toLowerCase().includes(state.filter.toLowerCase()))})).filter(g => g.keys.length)
  const checks = state.system?.checks || []
  const pass = checks.filter(x=>x.status==='passed').length
  const fail = checks.filter(x=>x.status==='failed').length
  const warning = checks.filter(x=>x.status==='warning').length
  const notTested = checks.filter(x=>x.status==='not_tested').length
  app.innerHTML = `
    <header class="top"><div class="brand"><div class="mark">T</div><div><b>TIKORA</b><small>ENVIRONMENT TEST CENTRE</small></div></div><div class="topright"><span class="live-dot"></span><span>SECURE DIAGNOSTICS</span><button id="signout" class="ghost" ${state.session?'':'hidden'}>Sign out</button></div></header>
    <main>
      <section class="hero"><div><div class="eyebrow">CONFIGURATION · PROVIDERS · SERVICE HEALTH</div><h1>Environment Test Centre</h1><p>Verify required configuration and run real provider connection tests. Secrets stay on the server and are never displayed here.</p></div><div class="hero-icon">⌁</div></section>
      ${!supabase ? '<section class="panel error"><h2>Build configuration missing</h2><p>Set VITE_SUPABASE_URL and a browser-safe VITE_SUPABASE_PUBLISHABLE_KEY or VITE_SUPABASE_PUBLISHABLE_API_KEY on this static service, then rebuild.</p></section>' : ''}
      ${!state.session ? `
        <section class="panel login"><div><span class="eyebrow">ADMIN ACCESS</span><h2>Sign in to run diagnostics</h2><p>Use your existing TIKORA Super Admin account. Only authorized Super Admins can run provider tests.</p></div>
        <form id="login"><label>Email<input name="email" type="email" autocomplete="username" required placeholder="admin@example.com"></label><label>Password<input name="password" type="password" autocomplete="current-password" required placeholder="Your account password"></label><button class="primary" type="submit" ${supabase?'':'disabled'}>Secure sign in <span>→</span></button><div id="loginmsg" class="message"></div></form></section>
      ` : `
        <section class="controlbar"><div class="identity"><span class="avatar">${esc((state.session.user.email||'A')[0].toUpperCase())}</span><div><b>${esc(state.session.user.email)}</b><small>Authenticated session · Super Admin permission checked by Supabase</small></div></div><button id="run" class="primary" ${state.busy?'disabled':''}>${state.busy?'Running tests…':'▶ Run all tests'}</button></section>
        <section class="metrics">
          <div class="metric"><small>CHECKS PASSED</small><strong class="green">${pass}</strong></div><div class="metric"><small>FAILED</small><strong class="red">${fail}</strong></div><div class="metric"><small>WARNINGS</small><strong class="amber">${warning}</strong></div><div class="metric"><small>NOT TESTED</small><strong>${notTested}</strong></div>
        </section>
        ${state.lastRun ? '<div class="runmeta">Last run: '+esc(new Date(state.lastRun).toLocaleString())+'</div>' : ''}
        <section class="panel"><div class="sectionhead"><div><span class="eyebrow">LIVE TEST RESULTS</span><h2>Provider connection checks</h2></div><span class="subtle">Server-side verification</span></div>
          ${state.provider?.error ? '<div class="message bad">Provider tests: '+esc(state.provider.error)+'</div>' : ''}
          ${checks.length ? checks.map(c=>`<div class="checkrow"><div class="checkmain"><b>${esc(c.component)} · ${esc(c.key.replaceAll('_',' '))}</b><small>${esc(c.message)}</small></div><div class="checkend">${statusPill(c.status)}<small>${Number(c.durationMs||0)} ms</small></div></div>`).join('') : '<div class="empty">Run all tests to retrieve live provider results.</div>'}
          ${state.provider?.providers ? Object.entries(state.provider.providers).map(([k,v])=>`<div class="checkrow"><div class="checkmain"><b>${esc(k.replace(/([A-Z])/g,' $1'))}</b><small>${esc(v.detail || (v.connected?'Connection verified':v.oauthConnected?'OAuth verified':'Provider probe completed'))}</small></div><div class="checkend">${statusPill(v.connected||v.oauthConnected?'passed':v.configured===false?'missing':v.configured?'failed':'not_tested')}</div></div>`).join('') : ''}
        </section>
        ${state.provider?.renderInventory ? (() => {
          const audit = state.provider.renderInventory
          const services = Array.isArray(audit.services) ? audit.services : []
          const passed = services.filter(s => s.paypalSandbox?.status === 'passed' || s.paypalLive?.status === 'passed' || s.livekit?.status === 'passed').length
          const failed = services.filter(s => s.paypalSandbox?.status === 'failed' || s.paypalLive?.status === 'failed' || s.livekit?.status === 'failed').length
          const findings = services.reduce((n,s) => n + (s.securityFindings?.length || 0), 0)
          return `<section class="panel"><div class="sectionhead"><div><span class="eyebrow">ALL-SERVICE AUDIT</span><h2>Render services & provider configuration</h2><p class="muted">${esc(audit.message || '')} ${services.length} services included.</p></div><span class="subtle">${esc(audit.status || 'not_tested').toUpperCase()}</span></div>
            <div class="inventory-summary"><span>${services.length} services audited</span><span>${passed} provider pass results</span><span>${failed} provider failures</span><span>${findings} security findings</span></div>
            ${services.map(s => `<details class="service-audit"><summary><span><b>${esc(s.name)}</b><small>${esc(s.type)} · ${(s.keyNames||[]).length} environment keys</small></span><span class="service-status">${statusPill(s.inventoryStatus === 'failed' ? 'failed' : s.inventoryStatus !== 'passed' || s.securityFindings?.length ? 'warning' : 'configured')}</span></summary>
              <div class="service-provider-grid">
                <div><small>Service reachability</small>${statusPill(s.serviceHealth?.status || 'not_tested')}<small>${esc(s.serviceHealth?.reason || '')}</small></div>
                <div><small>PayPal Sandbox</small>${statusPill(s.paypalSandbox?.status || 'not_tested')}</div>
                <div><small>PayPal Live</small>${statusPill(s.paypalLive?.status || 'not_tested')}</div>
                <div><small>LiveKit</small>${statusPill(s.livekit?.status || 'not_tested')}</div>
              </div>
              ${s.securityFindings?.length ? `<div class="security-findings">${s.securityFindings.map(x=>'<p>'+esc(x)+'</p>').join('')}</div>` : ''}
              <div class="key-inventory"><b>Environment key names</b><p>${(s.keyNames||[]).map(k=>'<code>'+esc(k)+'</code>').join(' ') || 'No keys returned'}</p>
                <small>Direct: ${(s.directKeyNames||[]).length} · Linked groups: ${(s.groupKeyNames||[]).length}</small>
              </div>
              ${s.paypalSandbox?.reason || s.paypalLive?.reason || s.livekit?.reason ? '<p class="muted">'+esc(s.paypalSandbox?.reason || s.paypalLive?.reason || s.livekit?.reason)+'</p>' : ''}
            </details>`).join('')}
            <p class="muted inventory-scope">${esc(audit.scope || '')}</p>
          </section>`
        })() : ''}
        <section class="panel recovery-panel">
          <div class="sectionhead"><div><span class="eyebrow">ACTIONABLE RECOVERY</span><h2>Repair & recovery operations</h2><p class="muted">Inspect live TIKORA Render service states. Supported repairs require explicit Super Admin approval and are audited.</p></div><div class="recovery-header-actions"><button id="recovery-inspect" class="secondary" ${state.recoveryBusy?'disabled':''}>${state.recoveryBusy?'Working…':'Inspect recovery options'}</button>${(state.recovery?.services||[]).some(service=>(service.availableRepairs||[]).length>0)?'<button id="recovery-all" class="primary" '+(state.recoveryBusy?'disabled':'')+'>'+(state.recoveryBusy?'Recovering…':'Repair all eligible')+'</button>':''}</div></div>
          <p class="muted" role="status">${esc(state.recovery?.message || 'No recovery inventory loaded yet.')}</p>
          ${(state.recovery?.services || []).map(service => `<div class="recovery-service"><div><b>${esc(service.name)}</b><small>${esc(service.type)} · Latest deployment: ${esc(service.latestDeploy?.status || 'not available')} · Health: ${esc(service.healthCheck?.status || 'not tested')} · ${service.suspended?'Suspended':'Not suspended'}</small></div>
            <div class="recovery-actions">${(service.availableRepairs || []).map(repair => `<button class="secondary recovery-action" data-recovery-id="${esc(service.id)}" data-recovery-operation="${esc(repair.operation)}" ${state.recoveryBusy?'disabled':''}>${esc(repair.label)}</button>`).join('') || '<span class="subtle">No supported repair indicated</span>'}</div>
          </div>`).join('')}
          <p class="muted inventory-scope">The recovery executor currently supports resuming a TIKORA service confirmed suspended and retrying a deployment confirmed failed. It does not guess credentials, change environment values, alter database contents, terminate LIVE rooms or delete data. A request being accepted is not the same as a passing health check.</p>
        </section>
      `}
      <section class="panel"><div class="sectionhead"><div><span class="eyebrow">CONFIGURATION CATALOGUE</span><h2>Environment key inventory</h2><p class="muted">Search expected key names. Status only changes when the corresponding live test can verify that key.</p></div></div>
        <input id="filter" class="search" placeholder="Search key names…" value="${esc(state.filter)}" />
        ${filtered.map(g=>`<div class="keygroup"><h3>${esc(g.name)} <span>${g.keys.length} keys</span></h3>${g.keys.map(k=>`<div class="keyrow"><code>${esc(k)}</code><div>${statusPill(keyStatus(k))}</div></div>`).join('')}</div>`).join('')}
      </section>
      <section class="panel note"><div class="noteicon">i</div><div><b>Important: honest test coverage</b><p>This centre inventories direct and linked environment key names, probes each TIKORA Render service URL, and tests PayPal OAuth/webhooks and LiveKit server authentication using effective server-side configuration where supported. Static-site provider-auth probes are marked NOT APPLICABLE, not NOT TESTED. GitHub Actions secrets and Supabase Edge Function secrets remain separate scopes and require separate provider-side checks. Key inventory means CONFIGURED, not authenticated. Secret values are never displayed.</p></div></section>
      <footer>TIKORA Environment Test Centre <span>·</span> Independent test service <span>·</span> No production credentials modified</footer>
    </main>`
  const login = document.querySelector('#login')
  if(login) login.addEventListener('submit', async e=>{
    e.preventDefault(); const b=login.querySelector('button'); b.disabled=true
    const fd=new FormData(login); const {data,error}=await supabase.auth.signInWithPassword({email:fd.get('email'),password:fd.get('password')})
    const msg=document.querySelector('#loginmsg')
    if(error){msg.textContent=error.message;msg.className='message bad';b.disabled=false;return}
    state.session=data.session; render(); 
  })
  document.querySelector('#signout')?.addEventListener('click',async()=>{await supabase.auth.signOut({ scope: 'local' });state.session=null;state.provider=null;state.system=null;render()})
  document.querySelector('#run')?.addEventListener('click',runTests)
  document.querySelector('#recovery-inspect')?.addEventListener('click',inspectRecovery)
  document.querySelector('#recovery-all')?.addEventListener('click',repairAllEligible)
  document.querySelectorAll('.recovery-action').forEach(button => button.addEventListener('click', () => executeRecovery(button.dataset.recoveryId, button.dataset.recoveryOperation)))
  document.querySelector('#filter')?.addEventListener('input',e=>{state.filter=e.target.value;const pos=e.target.selectionStart;render();const el=document.querySelector('#filter');el.focus();el.setSelectionRange(pos,pos)})
}
async function repairAllEligible(){
  if(!supabase || !state.session || state.recoveryBusy) return
  const eligible=(state.recovery?.services||[]).reduce((count,service)=>count+(service.availableRepairs||[]).length,0)
  if(!eligible){state.recovery={...(state.recovery||{}),message:'No currently eligible recovery actions were found.'};render();return}
  if(!window.confirm(`Approve batch recovery for ${eligible} currently eligible TIKORA Render action(s)? Each service will be re-checked immediately before its operation. Only suspended services will be resumed and deployments confirmed failed will be retried. Each operation is audited separately.`)) return
  state.recoveryBusy=true
  state.recovery={...(state.recovery||{}),message:'Running one-click recovery across eligible TIKORA services…'}
  render()
  try{
    const {data,error}=await supabase.functions.invoke('system-recovery',{body:{action:'execute_all',confirmation:'RECOVER_ALL'}})
    if(error) throw error
    if(!data?.ok) throw new Error(data?.error || 'Batch recovery did not complete.')
    state.recovery={...(state.recovery||{}),message:`Batch complete: ${data.accepted} accepted, ${data.skipped} skipped, ${data.failed} failed. Re-run diagnostics and confirm each health check before declaring recovery complete.${data.truncated?' The batch was capped at 50 services; inspect and repeat for remaining services.':''}`}
    state.recoveryBusy=false
    await inspectRecovery()
    await runTests()
  }catch(e){
    state.recovery={...(state.recovery||{}),message:e instanceof Error?e.message:'Batch recovery failed.'}
  }finally{
    state.recoveryBusy=false
    render()
  }
}
async function inspectRecovery(){
  if(!supabase || !state.session || state.recoveryBusy) return
  state.recoveryBusy=true
  state.recovery={...(state.recovery||{}),message:'Inspecting TIKORA Render service states…'}
  render()
  try{
    const {data,error}=await supabase.functions.invoke('system-recovery',{body:{action:'inspect'}})
    if(error) throw error
    if(!data?.ok) throw new Error(data?.error || 'Recovery inventory could not be loaded.')
    state.recovery={services:data.services||[],message:`${(data.services||[]).length} TIKORA service(s) inspected. Review each offered operation before approving it.`}
  }catch(e){
    state.recovery={...(state.recovery||{}),message:e instanceof Error?e.message:'Recovery inspection failed.'}
  }finally{
    state.recoveryBusy=false
    render()
  }
}
async function executeRecovery(serviceId,operation){
  if(!supabase || !state.session || state.recoveryBusy || !serviceId) return
  const service=(state.recovery?.services||[]).find(item=>item.id===serviceId)
  if(!service) return
  const label=operation==='resume_service'?'resume this suspended service':'retry this failed deployment'
  if(!window.confirm(`Approve recovery for ${service.name}? This will ${label} on Render. It will not change credentials, database data or user accounts. The action is recorded in the Admin audit log.`)) return
  state.recoveryBusy=true
  state.recovery={...(state.recovery||{}),message:`Executing approved recovery for ${service.name}…`}
  render()
  try{
    const {data,error}=await supabase.functions.invoke('system-recovery',{body:{action:'execute',serviceId,operation,confirmation:'RECOVER'}})
    if(error) throw error
    if(!data?.ok) throw new Error(data?.error || 'Render did not accept the recovery operation.')
    state.recovery={...(state.recovery||{}),message:data.verificationNote || 'Recovery accepted. A separate health check is required to verify service readiness.'}
    state.recoveryBusy=false
    await inspectRecovery()
    await runTests()
  }catch(e){
    state.recovery={...(state.recovery||{}),message:e instanceof Error?e.message:'Recovery operation failed.'}
  }finally{
    state.recoveryBusy=false
    render()
  }
}
async function runTests(){
  state.busy=true;render()
  try{
    const {data:{session},error:sessionError}=await supabase.auth.getSession()
    if(sessionError||!session){state.session=null;throw new Error('Your session expired. Sign in again.')}
    state.session=session
    const results=await Promise.allSettled([
      supabase.functions.invoke('provider-diagnostics',{body:{}}),
      supabase.functions.invoke('system-diagnostics',{body:{action:'run'}})
    ])
    const providerResult=results[0].status==='fulfilled' ? results[0].value : null
    const systemResult=results[1].status==='fulfilled' ? results[1].value : null
    if(providerResult && !providerResult.error && !providerResult.data?.error) state.provider=providerResult.data
    else state.provider={error:providerResult?.error?.message || providerResult?.data?.error || (results[0].status==='rejected' ? String(results[0].reason) : 'Provider diagnostics did not return a result.')}
    if(systemResult && !systemResult.error && !systemResult.data?.error) state.system=systemResult.data
    else state.system={checks:[{key:'system_diagnostics_request',component:'System diagnostics',status:'failed',durationMs:0,message:systemResult?.error?.message || systemResult?.data?.error || (results[1].status==='rejected' ? String(results[1].reason) : 'System diagnostics did not return a result.')} ]}
    if(state.provider?.error && state.system?.checks?.[0]?.key==='system_diagnostics_request') throw new Error('Both provider and system diagnostics failed. '+state.provider.error+' '+state.system.checks[0].message)
    state.lastRun=state.provider?.checkedAt||state.system?.checkedAt||new Date().toISOString()
  }catch(e){state.system={checks:[{key:'diagnostics_request',component:'Test Centre',status:'failed',durationMs:0,message:e.message}]}}
  finally{state.busy=false;render()}
}
async function init(){
  if(supabase){const {data}=await supabase.auth.getSession();state.session=data.session;supabase.auth.onAuthStateChange((_event,session)=>{state.session=session;render()})}
  render()
}
init()
