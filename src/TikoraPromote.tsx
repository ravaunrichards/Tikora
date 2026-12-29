import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './tikora-promote.css'

type PromotionPost = { id: string; title: string }
type Tab = 'overview' | 'create' | 'orders' | 'earn' | 'referrals' | 'wallet' | 'account' | 'admin'
type Row = Record<string, any>
const tabs: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' }, { id: 'create', label: 'Create order' },
  { id: 'orders', label: 'My orders' }, { id: 'earn', label: 'Earn coins' },
  { id: 'referrals', label: 'Referrals' }, { id: 'wallet', label: 'Promotion coins' },
  { id: 'account', label: 'My account' },
]
const number = (value: unknown) => Number(value ?? 0).toLocaleString()
const errorText = (error: unknown) => error instanceof Error ? error.message : String((error as any)?.message ?? 'Something went wrong.')

export function Promote({ posts: _posts, session, isAdmin = false, onNavigate, onSignOut }: { posts: PromotionPost[]; session?: Session | null; isAdmin?: boolean; onNavigate?: (screen: string) => void; onSignOut?: () => void }) {
  const userId = session?.user.id ?? null
  const promoteEnabled = import.meta.env.VITE_TIKORA_PROMOTE_ENABLED === 'true'
  const [tab, setTab] = useState<Tab>('overview')
  const [wallet, setWallet] = useState<Row | null>(null)
  const [orders, setOrders] = useState<Row[]>([])
  const [tasks, setTasks] = useState<Row[]>([])
  const [claims, setClaims] = useState<Row[]>([])
  const [ledger, setLedger] = useState<Row[]>([])
  const [packages, setPackages] = useState<Row[]>([])
  const [couponCode, setCouponCode] = useState('')
  const [adminReferralReward, setAdminReferralReward] = useState(10)
  const [referralCode, setReferralCode] = useState('')
  const [referralInput, setReferralInput] = useState('')
  const [leaderboard, setLeaderboard] = useState<Row[]>([])
  const [myReferrals, setMyReferrals] = useState<Row[]>([])
  const [taskProofs, setTaskProofs] = useState<Record<string,string>>({})
  const [adminTaskUrl, setAdminTaskUrl] = useState('')
  const [period, setPeriod] = useState('all_time')
  const [platform, setPlatform] = useState('tikora')
  const [targetUsername, setTargetUsername] = useState('')
  const [targetUrl, setTargetUrl] = useState('')
  const [objective, setObjective] = useState('tikora_discovery')
  const [budget, setBudget] = useState(100)
  const [duration, setDuration] = useState(3)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [adminTitle, setAdminTitle] = useState('')
  const [adminDescription, setAdminDescription] = useState('')
  const [adminReward, setAdminReward] = useState(10)
  const [adminTaskType, setAdminTaskType] = useState('follow_tikora')
  const [adminPackageName, setAdminPackageName] = useState('')
  const [adminPackageCoins, setAdminPackageCoins] = useState(100)
  const [adminPackagePrice, setAdminPackagePrice] = useState('1.00')
  const [adminCampaigns, setAdminCampaigns] = useState<Row[]>([])
  const [adminClaims, setAdminClaims] = useState<Row[]>([])
  const [adminReferrals, setAdminReferrals] = useState<Row[]>([])
  const [adminCouponCode, setAdminCouponCode] = useState('')
  const [adminCouponBonus, setAdminCouponBonus] = useState(50)
  const client = supabase as any
  const navigationTabs = isAdmin ? [...tabs, { id: 'admin' as Tab, label: 'Admin Centre' }] : tabs

  const refresh = useCallback(async () => {
    if (!userId || !supabase) return
    const [w, o, t, c, l, code, packageResult, referralResult] = await Promise.all([
      client.from('promote_coin_wallets').select('*').eq('user_id', userId).maybeSingle(),
      client.from('promote_campaigns').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(30),
      client.from('promote_tasks').select('*').eq('active', true).order('created_at', { ascending: false }).limit(40),
      client.from('promote_task_claims').select('*').eq('user_id', userId).order('started_at', { ascending: false }).limit(40),
      client.from('promote_coin_ledger').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(30),
      client.rpc('promote_ensure_referral_code'),
      client.from('promote_coin_packages').select('*').eq('active', true).order('display_order'),
      client.from('promote_referrals').select('id,status,created_at,qualified_at').eq('referrer_user_id', userId).order('created_at', { ascending: false }).limit(500),
    ])
    for (const result of [w,o,t,c,l,code,packageResult,referralResult]) if (result.error) throw result.error
    setWallet(w.data)
    setOrders(o.data ?? [])
    setTasks(t.data ?? [])
    setClaims(c.data ?? [])
    setLedger(l.data ?? [])
    setPackages(packageResult.data ?? [])
    setMyReferrals(referralResult.data ?? [])
    setReferralCode(String(code.data ?? ''))
    setLastUpdated(new Date())
  }, [userId])

  const refreshAdmin = useCallback(async () => {
    if (!userId || !isAdmin || !supabase) return
    const [campaignResult, claimResult, referralResult] = await Promise.all([
      client.rpc('admin_promote_list_campaigns'),
      client.rpc('admin_promote_list_task_claims'),
      client.rpc('admin_promote_list_referrals'),
    ])
    if (campaignResult.error) throw campaignResult.error
    if (claimResult.error) throw claimResult.error
    if (referralResult.error) throw referralResult.error
    setAdminCampaigns(campaignResult.data ?? [])
    setAdminClaims(claimResult.data ?? [])
    setAdminReferrals(referralResult.data ?? [])
  }, [userId, isAdmin])

  const refreshLeaderboard = useCallback(async () => {
    if (!userId || !supabase) return
    const { data, error } = await client.rpc('promote_referral_leaderboard', { p_period: period })
    if (error) throw error
    setLeaderboard(data ?? [])
  }, [userId, period])

  useEffect(() => {
    if (!userId) return
    let active = true
    void Promise.all([refresh(), refreshLeaderboard(), refreshAdmin()]).catch((error) => { if (active) setMessage(errorText(error)) })
    const poll = window.setInterval(() => { void Promise.all([refresh(), refreshLeaderboard(), refreshAdmin()]).catch((e) => setMessage(errorText(e))) }, 30000)
    const channel = client.channel('promote-user-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'promote_campaigns', filter: 'user_id=eq.' + userId }, () => { void refresh().catch((e) => setMessage(errorText(e))) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'promote_coin_ledger', filter: 'user_id=eq.' + userId }, () => { void refresh().catch((e) => setMessage(errorText(e))) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'promote_task_claims', filter: 'user_id=eq.' + userId }, () => { void refresh().catch((e) => setMessage(errorText(e))) })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'promote_referrals', filter: 'referrer_user_id=eq.' + userId }, () => { void refresh().catch((e) => setMessage(errorText(e))) })
      .subscribe()
    return () => { active = false; window.clearInterval(poll); void client.removeChannel(channel) }
  }, [userId, refresh, refreshLeaderboard, refreshAdmin])

  const totalCoins = useMemo(() => Number(wallet?.purchased_balance ?? 0) + Number(wallet?.earned_balance ?? 0) + Number(wallet?.bonus_balance ?? 0), [wallet])
  const claimsByTask = useMemo(() => new Set(claims.map((claim) => claim.task_id)), [claims])
  const referralSeries = useMemo(() => Array.from({ length: 14 }, (_, index) => {
    const day = new Date(); day.setHours(0,0,0,0); day.setDate(day.getDate() - (13-index))
    const next = new Date(day); next.setDate(next.getDate()+1)
    const created = myReferrals.filter((r) => new Date(r.created_at) >= day && new Date(r.created_at) < next).length
    const qualified = myReferrals.filter((r) => r.qualified_at && new Date(r.qualified_at) >= day && new Date(r.qualified_at) < next).length
    return { label: day.toLocaleDateString(undefined,{month:'short',day:'numeric'}), created, qualified }
  }), [myReferrals])

  async function runAction(action: () => Promise<unknown>, success: string) {
    setBusy(true); setMessage('')
    try { await action(); await refresh(); setMessage(success) }
    catch (error) { setMessage(errorText(error)) }
    finally { setBusy(false) }
  }

  async function createCampaign(event: FormEvent) {
    event.preventDefault()
    if (!userId) return setMessage('Sign in to TIKORA to create a promotion order.')
    const handle = targetUsername.trim().replace(/^@/, '')
    const generatedUrl = targetUrl.trim() || (handle ? platform === 'tikora' ? window.location.origin + '/?profile=' + encodeURIComponent(handle) : platform === 'tiktok' ? 'https://www.tiktok.com/@' + encodeURIComponent(handle) : platform === 'youtube' ? 'https://www.youtube.com/@' + encodeURIComponent(handle) : platform === 'instagram' ? 'https://www.instagram.com/' + encodeURIComponent(handle) + '/' : platform === 'facebook' ? 'https://www.facebook.com/' + encodeURIComponent(handle) : '' : '')
    if (!/^https?:\/\//i.test(generatedUrl)) return setMessage('Enter a username or public profile/content URL.')
    await runAction(async () => {
      const { error } = await client.rpc('promote_start_campaign', {
        p_platform: platform, p_target_username: targetUsername.trim() || null,
        p_target_url: generatedUrl, p_objective: objective, p_budget_coins: budget,
        p_duration_days: duration, p_audience: {}, p_disclosure: 'Paid promotion',
      })
      if (error) throw error
      setTab('orders')
    }, 'Order submitted for review. Your Promotion Coins have been reserved. Campaign delivery is not active until approved and connected to an authorized provider.')
  }

  async function adminReviewCampaign(id: string, status: 'approved' | 'rejected') {
    await runAction(async () => { const { error } = await client.rpc('admin_promote_review_campaign', { p_campaign_id: id, p_status: status, p_reason: status === 'rejected' ? 'Campaign did not pass policy review.' : null }); if (error) throw error; await refreshAdmin() }, status === 'approved' ? 'Campaign approved. Provider delivery still requires an active authorized integration.' : 'Campaign rejected and reserved Promotion Coins refunded.')
  }
  async function adminReviewTask(id: string, approve: boolean) {
    await runAction(async () => { const { error } = await client.rpc('admin_promote_review_task', { p_claim_id: id, p_approve: approve, p_reason: approve ? null : 'Task evidence did not meet the requirements.' }); if (error) throw error; await refreshAdmin() }, approve ? 'Task approved and earned coins credited.' : 'Task rejected.')
  }
  async function adminSaveTask(event: FormEvent) {
    event.preventDefault()
    await runAction(async () => { const { error } = await client.rpc('admin_promote_save_task', { p_task_id: null, p_title: adminTitle, p_description: adminDescription, p_task_type: adminTaskType, p_target_url: adminTaskUrl.trim() || null, p_reward_coins: adminReward, p_max_claims: null, p_starts_at: new Date().toISOString(), p_ends_at: null, p_active: true, p_verification_method: 'manual_review' }); if (error) throw error; setAdminTitle(''); setAdminDescription(''); setAdminTaskUrl(''); await refresh() }, 'Task published to the Earn Coins marketplace.')
  }
  async function adminSavePackage(event: FormEvent) {
    event.preventDefault()
    await runAction(async () => { const { error } = await client.rpc('admin_promote_save_package', { p_package_id: null, p_name: adminPackageName, p_coin_amount: adminPackageCoins, p_price_amount: Number(adminPackagePrice), p_currency_code: 'USD', p_bonus_coins: 0, p_active: true, p_display_order: 0 }); if (error) throw error; setAdminPackageName(''); }, 'Promotion Coin package saved. Checkout is not enabled until a payment provider is connected.')
  }

  async function claimTask(taskId: string) {
    await runAction(async () => { const { error } = await client.rpc('promote_claim_task', { p_task_id: taskId }); if (error) throw error }, 'Task started. Follow the task instructions and submit it for verification.')
  }
  async function submitTask(claimId: string) {
    await runAction(async () => { const { error } = await client.rpc('promote_submit_task', { p_claim_id: claimId, p_proof_url: taskProofs[claimId]?.trim() || null }); if (error) throw error }, 'Task submitted for review. Coins are credited only after approval.')
  }
  async function redeemCoupon(event: FormEvent) {
    event.preventDefault()
    await runAction(async () => { const { error } = await client.rpc('promote_redeem_coupon', { p_code: couponCode.trim().toUpperCase() }); if (error) throw error; setCouponCode('') }, 'Coupon redeemed. Your bonus coins have been credited.')
  }
  async function adminSaveCoupon(event: FormEvent) {
    event.preventDefault()
    await runAction(async () => { const { error } = await client.rpc('admin_promote_save_coupon', { p_code: adminCouponCode.trim().toUpperCase(), p_bonus_coins: adminCouponBonus, p_active: true, p_starts_at: new Date().toISOString(), p_ends_at: null, p_max_redemptions: null }); if (error) throw error; setAdminCouponCode('') }, 'Coupon created and activated.')
  }
  async function adminReviewReferral(id: string, qualify: boolean) {
    await runAction(async () => { const { error } = await client.rpc('admin_promote_review_referral', { p_referral_id: id, p_qualify: qualify, p_reason: qualify ? null : 'Referral did not meet qualification requirements.' }); if (error) throw error; await refreshAdmin() }, qualify ? 'Referral qualified and reward credited.' : 'Referral rejected.')
  }
  async function adminSetReferralReward(event: FormEvent) {
    event.preventDefault()
    await runAction(async () => { const { error } = await client.rpc('admin_promote_set_referral_reward', { p_reward_coins: adminReferralReward }); if (error) throw error }, 'Referral reward settings updated.')
  }

  async function applyReferral(event: FormEvent) {
    event.preventDefault()
    await runAction(async () => { const { error } = await client.rpc('promote_set_referral_code', { p_code: referralInput.trim().toUpperCase() }); if (error) throw error; setReferralInput('') }, 'Referral attribution saved.')
    await refreshLeaderboard().catch((error) => setMessage(errorText(error)))
  }
  function copyReferral() {
    const url = window.location.origin + '/?ref=' + encodeURIComponent(referralCode)
    void navigator.clipboard?.writeText(url).then(() => setMessage('Referral link copied.')).catch(() => setMessage(url))
  }

  if (!promoteEnabled) return <div className="page-stack tikora-promote"><header className="tp-hero"><div><span className="tp-eyebrow">CREATOR GROWTH NETWORK</span><h1>TIKORA PROMOTE</h1><p>Promotion, creator rewards and referral growth.</p></div></header><section className="panel-card tp-signin"><h2>Controlled rollout pending</h2><p>The Promote feature is implemented in the TIKORA application, but production activation is held until the dedicated database migrations are safely reconciled and applied. This protects your account and prevents incomplete coin or order operations.</p></section></div>

  if (!userId) return <div className="page-stack tikora-promote"><header className="tp-hero"><span className="tp-eyebrow">TIKORA CREATOR GROWTH</span><h1>TIKORA PROMOTE</h1><p>Promote creators, grow your audience, complete community tasks and invite new members.</p></header><section className="panel-card tp-signin"><h2>Sign in to use Promote</h2><p>Your Promote account uses your existing TIKORA sign-in and profile. No external social-media password is required.</p></section></div>

  return <div className="page-stack tikora-promote">
    <header className="tp-hero"><div><span className="tp-eyebrow">CREATOR GROWTH NETWORK</span><h1>TIKORA PROMOTE</h1><p>Promote your presence. Support creators. Earn rewards. Build the community.</p></div><div className="tp-coin-total"><span>Promotion Coins</span><strong>{number(totalCoins)}</strong><small>Separate from LIVE gift coins</small></div></header>
    <nav className="tp-tabs" aria-label="Promote navigation">{navigationTabs.map((item) => <button key={item.id} type="button" className={tab === item.id ? 'active' : ''} onClick={() => { setTab(item.id); setMessage('') }}>{item.label}</button>)}</nav>
    {message && <div className="tp-message" role="status">{message}</div>}
    {tab === 'overview' && <><div className="tp-stat-grid"><article><span>Available coins</span><strong>{number(totalCoins)}</strong></article><article><span>My orders</span><strong>{orders.length}</strong></article><article><span>Tasks started</span><strong>{claims.length}</strong></article><article><span>Qualified referrals</span><strong>{'—'}</strong></article></div><div className="tp-card-grid"><button onClick={() => setTab('create')}><b>Create promotion</b><span>Start an account, video or website campaign.</span></button><button onClick={() => setTab('earn')}><b>Earn coins</b><span>Complete eligible TIKORA community tasks.</span></button><button onClick={() => setTab('referrals')}><b>Invite & earn</b><span>Share your referral link and track qualified users.</span></button><button onClick={() => setTab('wallet')}><b>Promotion wallet</b><span>Review coin balances and transaction history.</span></button></div><p className="tp-muted">Updated {lastUpdated?.toLocaleTimeString() ?? '—'}. Order metrics appear only when supported by verified provider or TIKORA events.</p></>}
    {tab === 'create' && <section className="panel-card tp-panel"><h2>Create promotion order</h2><p className="tp-muted">Create a campaign request. External delivery requires an approved advertising provider; TIKORA will never ask for your social-media password.</p><form onSubmit={createCampaign} className="tp-form"><label>Platform<select value={platform} onChange={(e) => setPlatform(e.target.value)}><option value="tikora">TIKORA</option><option value="tiktok">TikTok</option><option value="youtube">YouTube</option><option value="instagram">Instagram</option><option value="facebook">Facebook</option><option value="other">Other</option></select></label><label>Public username (optional)<input value={targetUsername} onChange={(e) => setTargetUsername(e.target.value)} placeholder="@username" maxLength={100}/></label><label>Public profile or content URL (optional if username supplied)<input type="text" value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} placeholder="https://..."/></label><label>Promotion objective<select value={objective} onChange={(e) => setObjective(e.target.value)}><option value="tikora_discovery">TIKORA creator discovery</option><option value="reach">Reach / impressions</option><option value="video_views">Video views</option><option value="profile_visits">Profile visits</option><option value="website_clicks">Website clicks</option><option value="leads">Leads (where supported)</option></select></label><div className="tp-two"><label>Promotion Coins<input type="number" min="1" max="10000000" value={budget} onChange={(e) => setBudget(Math.max(1, Math.min(10000000, Number(e.target.value) || 1)))}/></label><label>Duration (days)<input type="number" min="1" max="90" value={duration} onChange={(e) => setDuration(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}/></label></div><button className="button button-primary" disabled={busy || totalCoins < budget}>Submit promotion order</button>{totalCoins < budget && <small className="tp-muted">Insufficient Promotion Coins. Recharge packages will appear once the dedicated payment integration is enabled.</small>}</form></section>}
    {tab === 'orders' && <section className="panel-card tp-panel"><h2>My orders</h2>{orders.length ? orders.map((order) => <article className="tp-list-row" key={order.id}><div><b>{order.platform.toUpperCase()} · {order.objective.replaceAll('_',' ')}</b><small>{order.target_username || order.target_url}</small><small>{number(order.budget_coins)} coins · {order.duration_days} days · {new Date(order.created_at).toLocaleDateString()}</small></div><span className="tp-status">{order.status.replaceAll('_',' ')}</span></article>) : <p className="tp-empty">No promotion orders yet.</p>}</section>}
    {tab === 'earn' && <><section className="panel-card tp-panel"><h2>Earn coins</h2><p className="tp-muted">Only authentic TIKORA community tasks are available here. External follow, like, view and subscription exchanges are not enabled.</p>{tasks.length ? tasks.map((task) => { const claim = claims.find((item) => item.task_id === task.id); return <article className="tp-list-row" key={task.id}><div><b>{task.title}</b><small>{task.description}</small>{task.target_url && <a href={task.target_url} target="_blank" rel="noreferrer">Open task destination</a>}<small>{number(task.reward_coins)} coins · {task.task_type.replaceAll('_',' ')}</small></div>{claim ? <span className="tp-status">{claim.status}</span> : <button type="button" disabled={busy || claimsByTask.has(task.id)} onClick={() => void claimTask(task.id)}>Start task</button>}</article> }) : <p className="tp-empty">No active tasks are available right now.</p>}</section><section className="panel-card tp-panel"><h2>Task progress</h2>{claims.length ? claims.map((claim) => <article className="tp-list-row" key={claim.id}><div><b>Task {claim.id.slice(0,8)}</b><small>Started {new Date(claim.started_at).toLocaleString()}</small></div><span className="tp-status">{claim.status}</span>{claim.status === 'started' && <><input className="tp-proof-input" type="url" value={taskProofs[claim.id] || ''} onChange={(e) => setTaskProofs((current) => ({ ...current, [claim.id]: e.target.value }))} placeholder="Optional proof URL"/><button type="button" disabled={busy} onClick={() => void submitTask(claim.id)}>Submit for review</button></>}</article>) : <p className="tp-empty">Your task activity will appear here.</p>}</section></>}
    {tab === 'referrals' && <><section className="panel-card tp-panel"><h2>Your referral code</h2><div className="tp-code">{referralCode || 'Loading…'}</div><button type="button" onClick={copyReferral} disabled={!referralCode}>Copy share link</button><button type="button" onClick={() => { const url = window.location.origin + '/?ref=' + encodeURIComponent(referralCode); if (navigator.share) void navigator.share({ title: 'Join me on TIKORA', text: 'Sign up with my TIKORA referral link.', url }).catch(() => undefined); else copyReferral() }} disabled={!referralCode}>Share</button><p className="tp-muted">Referral code is optional at signup. Rankings count qualified referrals, not raw link clicks.</p><form onSubmit={applyReferral} className="tp-inline-form"><label>Enter a referral code<input value={referralInput} onChange={(e) => setReferralInput(e.target.value)} placeholder="Enter code" minLength={6} maxLength={16}/></label><button type="submit" disabled={busy || referralInput.trim().length < 6}>Apply code</button></form></section><section className="panel-card tp-panel"><h2>Your referral results</h2><div className="tp-stat-grid"><article><span>Attributed signups</span><strong>{number(myReferrals.length)}</strong></article><article><span>Qualified referrals</span><strong>{number(myReferrals.filter((r) => r.status === 'qualified').length)}</strong></article><article><span>Awaiting review</span><strong>{number(myReferrals.filter((r) => ['registered','verified'].includes(r.status)).length)}</strong></article><article><span>Rejected</span><strong>{number(myReferrals.filter((r) => r.status === 'rejected').length)}</strong></article></div><h3>Last 14 days</h3><div className="tp-referral-chart" role="img" aria-label="Daily attributed registrations and qualified referrals for the last 14 days">{referralSeries.map((day) => <div className="tp-referral-day" key={day.label}><div className="tp-referral-bars"><span title={day.created + ' registrations'} style={{height: Math.max(3,day.created*12)+'px'}}/><i title={day.qualified + ' qualified'} style={{height: Math.max(3,day.qualified*12)+'px'}}/></div><small>{day.label}</small></div>)}</div><div className="tp-chart-legend"><span>Registrations</span><span>Qualified</span></div></section><section className="panel-card tp-panel"><div className="tp-section-title"><h2>Top 100 referral leaderboard</h2><select value={period} onChange={(e) => setPeriod(e.target.value)}><option value="all_time">All time</option><option value="day">Today</option><option value="week">This week</option><option value="month">This month</option></select></div>{leaderboard.length ? leaderboard.map((item) => <article className="tp-list-row" key={item.username}><b>#{item.rank} · {'@' + item.username}</b><strong>{number(item.qualified_referrals)} qualified</strong></article>) : <p className="tp-empty">No qualified referrals have been recorded yet.</p>}</section></>}
    {tab === 'wallet' && <section className="panel-card tp-panel"><h2>Promotion Coins wallet</h2><div className="tp-stat-grid"><article><span>Purchased</span><strong>{number(wallet?.purchased_balance)}</strong></article><article><span>Earned</span><strong>{number(wallet?.earned_balance)}</strong></article><article><span>Bonus</span><strong>{number(wallet?.bonus_balance)}</strong></article></div><div className="tp-wallet-notice">Promotion Coins are separate from TIKORA LIVE gift coins. Dedicated Promotion Coin checkout packages are not activated yet, so this screen will not charge your account or pretend a recharge succeeded.</div><h3>Recharge packages</h3>{packages.length ? packages.map((pack) => <article className="tp-list-row" key={pack.id}><div><b>{pack.name}</b><small>{number(pack.coin_amount)} coins{pack.bonus_coins ? ' + '+number(pack.bonus_coins)+' bonus' : ''}</small></div><strong>{pack.currency_code} {Number(pack.price_amount).toFixed(2)}</strong><button type="button" disabled title="Checkout is not yet connected">Checkout unavailable</button></article>) : <p className="tp-empty">No active recharge packages are configured.</p>}<form className="tp-inline-form" onSubmit={redeemCoupon}><label>Redeem coupon<input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="Enter coupon code" maxLength={40}/></label><button disabled={busy || !couponCode.trim()}>Redeem</button></form><h3>Transactions</h3>{ledger.length ? ledger.map((entry) => <article className="tp-list-row" key={entry.id}><div><b>{entry.description || entry.entry_type}</b><small>{new Date(entry.created_at).toLocaleString()}</small></div><strong>{entry.amount > 0 ? '+' : ''}{number(entry.amount)}</strong></article>) : <p className="tp-empty">No Promotion Coin transactions yet.</p>}</section>}
    {tab === 'admin' && isAdmin && <><section className="panel-card tp-panel"><h2>Pending campaign approvals</h2>{adminCampaigns.length ? adminCampaigns.map((order) => <article className="tp-list-row" key={order.campaign_id}><div><b>@{order.owner_username} · {order.platform.toUpperCase()} · {order.objective}</b><small>{order.target_url}</small><small>{number(order.budget_coins)} Promotion Coins</small></div><button disabled={busy} onClick={() => void adminReviewCampaign(order.campaign_id, 'approved')}>Approve</button><button disabled={busy} onClick={() => void adminReviewCampaign(order.campaign_id, 'rejected')}>Reject & refund</button></article>) : <p className="tp-empty">No campaigns awaiting review.</p>}</section><section className="panel-card tp-panel"><h2>Submitted task reviews</h2>{adminClaims.length ? adminClaims.map((claim) => <article className="tp-list-row" key={claim.claim_id}><div><b>{claim.task_title}</b><small>Submitted by {'@' + claim.claimant_username}</small></div><button disabled={busy} onClick={() => void adminReviewTask(claim.claim_id, true)}>Approve reward</button><button disabled={busy} onClick={() => void adminReviewTask(claim.claim_id, false)}>Reject</button></article>) : <p className="tp-empty">No submitted tasks awaiting review.</p>}</section><section className="panel-card tp-panel"><h2>Referral reward settings</h2><form className="tp-inline-form" onSubmit={adminSetReferralReward}><label>Coins per qualified referral<input type="number" min="0" max="1000000" value={adminReferralReward} onChange={(e) => setAdminReferralReward(Math.max(0, Number(e.target.value) || 0))}/></label><button disabled={busy}>Save referral reward</button></form><p className="tp-muted">A referral becomes qualified only after administrator review. Set reward to zero to pause referral rewards.</p></section><section className="panel-card tp-panel"><h2>Create Earn Coins task</h2><form className="tp-form" onSubmit={adminSaveTask}><label>Task title<input required maxLength={120} value={adminTitle} onChange={(e) => setAdminTitle(e.target.value)}/></label><label>Description<input value={adminDescription} onChange={(e) => setAdminDescription(e.target.value)}/></label><label>Task type<select value={adminTaskType} onChange={(e) => setAdminTaskType(e.target.value)}><option value="follow_tikora">Follow TIKORA creator</option><option value="view_tikora_content">View TIKORA content</option><option value="community_join">Join TIKORA community</option><option value="creator_feedback">Creator feedback</option><option value="survey">Survey</option></select></label><label>Target profile/content URL (optional)<input type="url" value={adminTaskUrl} onChange={(e) => setAdminTaskUrl(e.target.value)} placeholder="https://tikora..."/></label><label>Reward coins<input type="number" min="1" max="1000000" value={adminReward} onChange={(e) => setAdminReward(Math.max(1, Number(e.target.value) || 1))}/></label><button disabled={busy}>Publish task</button></form></section><section className="panel-card tp-panel"><h2>Create reward coupon</h2><form className="tp-inline-form" onSubmit={adminSaveCoupon}><label>Coupon code<input required maxLength={40} value={adminCouponCode} onChange={(e) => setAdminCouponCode(e.target.value.toUpperCase())}/></label><label>Bonus coins<input type="number" min="1" max="1000000" value={adminCouponBonus} onChange={(e) => setAdminCouponBonus(Math.max(1, Number(e.target.value) || 1))}/></label><button disabled={busy}>Create coupon</button></form></section><section className="panel-card tp-panel"><h2>Referral qualification queue</h2>{adminReferrals.length ? adminReferrals.map((ref) => <article className="tp-list-row" key={ref.referral_id}><div><b>@{ref.referrer_username}</b><small>Invited @{ref.referred_username}</small></div><button disabled={busy} onClick={() => void adminReviewReferral(ref.referral_id, true)}>Qualify & reward</button><button disabled={busy} onClick={() => void adminReviewReferral(ref.referral_id, false)}>Reject</button></article>) : <p className="tp-empty">No referrals awaiting review.</p>}</section><section className="panel-card tp-panel"><h2>Configure Promotion Coin package</h2><form className="tp-form" onSubmit={adminSavePackage}><label>Package name<input required value={adminPackageName} onChange={(e) => setAdminPackageName(e.target.value)}/></label><label>Coin amount<input type="number" min="1" value={adminPackageCoins} onChange={(e) => setAdminPackageCoins(Math.max(1, Number(e.target.value) || 1))}/></label><label>Price (USD)<input type="number" min="0.01" step="0.01" value={adminPackagePrice} onChange={(e) => setAdminPackagePrice(e.target.value)}/></label><button disabled={busy}>Save package</button></form></section></>}
    {tab === 'account' && <section className="panel-card tp-panel"><h2>My account & preferences</h2><p>Profile and sign-in are shared with your TIKORA account. External social passwords are never requested.</p><div className="tp-account-links">{[{label:'My Profile',screen:'profile'},{label:'Language',screen:'settings'},{label:'Theme',screen:'themes'},{label:'Notifications',screen:'notifications'},{label:'Security',screen:'settings'},{label:'Community',screen:'fan-club'},{label:'Support',screen:'faq'},{label:'About',screen:'faq'},{label:'Privacy Policy',screen:'faq'},{label:'Terms & Conditions',screen:'faq'},{label:'FAQ',screen:'faq'},{label:'Report a Problem',screen:'faq'}].map((item) => <button type="button" key={item.label} onClick={() => onNavigate?.(item.screen)}>{item.label}<span>Open in TIKORA</span></button>)}</div><button type="button" className="tp-logout" onClick={onSignOut}>Log out of TIKORA</button></section>}
  </div>
}
