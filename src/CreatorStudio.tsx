import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './creator-studio.css'

type Props = {
  session: Session | null
  onNotify: (message: string) => void
  onOpenPublishing: () => void
  onOpenFanClub: () => void
}
type Metrics = {
  followers: number; followers_30d: number; published_posts: number; scheduled_posts: number; views_30d: number
  likes: number; comments: number; reposts: number; engagement_rate: number
  live_sessions_30d: number; live_minutes_30d: number; live_unique_viewers_30d: number
  live_watch_seconds_30d: number; live_gift_coins: number; live_gift_transactions: number
  fan_club_members: number
}
type RevenueLine = { source_type: string; currency_code: string; available_minor: number; pending_minor: number }
type Overview = {
  currency_code: string
  metrics: Metrics
  earnings: { currency_code: string; available_minor: number; pending_minor: number; paid_minor: number; gift_coins_gross: number; revenue_breakdown: RevenueLine[] }
  monetization: { status: string; compliance_status: string; application_note: string | null; review_note: string | null; eligible: boolean; requirements: { minimum_followers: number; minimum_published_posts: number; minimum_views_30d: number; minimum_account_age_days: number; account_age_days: number } }
  top_posts: Array<{ id: string; caption: string; published_at: string | null; views: number; likes: number; comments: number }>
  audience_demographics: { status: string; message: string }
}
type Payout = { id: string; currency_code: string; amount_minor: number; status: string; requested_at: string; provider_payout_id: string | null; admin_note: string | null }
type CashEntry = { id:string; source_type:string; currency_code:string; gross_amount_minor:number; platform_fee_minor:number; net_amount_minor:number; status:string; verified_at:string }

const money = (minor: number, currency: string) => new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 2 }).format((minor || 0) / 100)
const count = (value: number) => Number(value || 0).toLocaleString()
const titleCase = (value: string) => value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())

export default function CreatorStudio({ session, onNotify, onOpenPublishing, onOpenFanClub }: Props) {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [cashEntries, setCashEntries] = useState<CashEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'overview' | 'analytics' | 'earnings' | 'monetization' | 'payouts'>('overview')
  const [applicationNote, setApplicationNote] = useState('')
  const [payoutAmount, setPayoutAmount] = useState('')

  const load = useCallback(async () => {
    if (!supabase || !session) { setOverview(null); setPayouts([]); setCashEntries([]); setLoading(false); return }
    setLoading(true); setError('')
    const db = supabase as any
    const [summary, history, ledger] = await Promise.all([
      db.rpc('get_tikora_creator_studio_overview'),
      db.from('creator_payout_requests').select('id,currency_code,amount_minor,status,requested_at,provider_payout_id,admin_note').eq('creator_id', session.user.id).order('requested_at', { ascending: false }).limit(50),
      db.from('creator_cash_ledger').select('id,source_type,currency_code,gross_amount_minor,platform_fee_minor,net_amount_minor,status,verified_at').eq('creator_id', session.user.id).order('verified_at', { ascending: false }).limit(100),
    ])
    if (summary.error) setError('Creator analytics could not be loaded: ' + summary.error.message)
    else setOverview(summary.data as Overview)
    if (history.error) setError((current) => current || 'Payout history could not be loaded: ' + history.error.message)
    else setPayouts((history.data ?? []) as Payout[])
    if (ledger.error) setError((current) => current || 'Earnings ledger could not be loaded: ' + ledger.error.message)
    else setCashEntries((ledger.data ?? []) as CashEntry[])
    setLoading(false)
  }, [session?.user.id])

  useEffect(() => { void load() }, [load])

  async function apply() {
    if (!supabase || busy) return
    setBusy(true); setError('')
    const { data, error: applyError } = await (supabase as any).rpc('apply_tikora_creator_monetization', { p_note: applicationNote.trim() || null })
    if (applyError) setError(applyError.message)
    else { setApplicationNote(''); onNotify('Your Tikora monetisation application has been submitted for compliance review.'); await load() }
    setBusy(false)
  }

  async function requestPayout() {
    if (!supabase || !overview || busy) return
    const amount = Number(payoutAmount)
    const minor = Math.round(amount * 100)
    if (!Number.isFinite(amount) || minor <= 0 || !Number.isSafeInteger(minor)) { setError('Enter a valid payout amount.'); return }
    setBusy(true); setError('')
    const { error: payoutError } = await (supabase as any).rpc('request_tikora_creator_payout', {
      p_amount_minor: minor, p_currency_code: overview.earnings.currency_code,
      p_idempotency_key: crypto.randomUUID(), p_creator_note: 'Creator Studio payout request',
    })
    if (payoutError) setError(payoutError.message)
    else { setPayoutAmount(''); onNotify('Your payout request has been submitted.'); await load() }
    setBusy(false)
  }

  const m = overview?.metrics
  const e = overview?.earnings
  const req = overview?.monetization.requirements
  const revenue = useMemo(() => e?.revenue_breakdown ?? [], [e?.revenue_breakdown])
  const tabs = [
    ['overview','Overview'],['analytics','Analytics'],['earnings','Earnings'],['monetization','Monetisation'],['payouts','Payouts'],
  ] as const

  return <div className="page-stack creator-studio-page">
    <div className="creator-studio-header">
      <div><span className="eyebrow">CREATOR CONTROL ROOM</span><h2>Creator Studio</h2><p>Publishing performance, LIVE activity, verified earnings and account standing in one place.</p></div>
      <div className="creator-studio-actions"><button type="button" className="button button-outline" onClick={onOpenPublishing}>Publishing studio</button><button type="button" className="button button-primary" onClick={onOpenFanClub}>Manage Fan Club</button></div>
    </div>
    {!session ? <section className="panel-card"><h3>Sign in to open Creator Studio</h3><p className="studio-muted">Your analytics and financial records are private to your Tikora account.</p></section>
      : loading ? <section className="panel-card creator-studio-loading">Loading your verified creator data…</section>
      : error && !overview ? <section className="panel-card creator-studio-error" role="alert">{error}<button type="button" className="button button-outline" onClick={() => void load()}>Retry</button></section>
      : overview && m && e ? <>
        {error && <div className="creator-studio-error" role="alert">{error}</div>}
        <div className="creator-studio-tabs" role="tablist" aria-label="Creator Studio sections">
          {tabs.map(([id,label]) => <button type="button" role="tab" aria-selected={tab===id} className={tab===id?'active':''} key={id} onClick={() => setTab(id)}>{label}</button>)}
        </div>
        {tab === 'overview' && <>
          <div className="creator-studio-metrics">
            <article><span>Total followers</span><strong>{count(m.followers)}</strong><small>Current audience</small></article>
            <article><span>Video views</span><strong>{count(m.views_30d)}</strong><small>Last 30 days</small></article>
            <article><span>Engagement rate</span><strong>{m.engagement_rate.toFixed(2)}%</strong><small>Likes + comments + reposts / views</small></article>
            <article><span>Published posts</span><strong>{count(m.published_posts)}</strong><small>{count(m.scheduled_posts)} scheduled</small></article>
          </div>
          <div className="creator-studio-grid">
            <section className="panel-card"><span className="eyebrow">LIVE PERFORMANCE</span><h3>{count(m.live_sessions_30d)} LIVE sessions</h3><div className="creator-studio-stat-row"><span>Broadcast minutes</span><strong>{count(Math.round(m.live_minutes_30d))}</strong></div><div className="creator-studio-stat-row"><span>Unique viewers</span><strong>{count(m.live_unique_viewers_30d)}</strong></div><div className="creator-studio-stat-row"><span>Watch time</span><strong>{(m.live_watch_seconds_30d / 3600).toFixed(1)} hours</strong></div></section>
            <section className="panel-card"><span className="eyebrow">COMMUNITY SUPPORT</span><h3>{count(m.fan_club_members)} Fan Club members</h3><div className="creator-studio-stat-row"><span>LIVE gift coins received</span><strong>{count(m.live_gift_coins)}</strong></div><div className="creator-studio-stat-row"><span>Video gift coins received</span><strong>{count(m.video_gift_coins)}</strong></div><div className="creator-studio-stat-row"><span>Gift transactions</span><strong>{count(m.live_gift_transactions + m.video_gift_transactions)}</strong></div><p className="creator-studio-disclaimer">Gift coins are support activity, not cash earnings or withdrawable funds.</p></section>
          </div>
        </>}
        {tab === 'analytics' && <>
          <div className="creator-studio-metrics compact"><article><span>Likes</span><strong>{count(m.likes)}</strong></article><article><span>Comments</span><strong>{count(m.comments)}</strong></article><article><span>Reposts</span><strong>{count(m.reposts)}</strong></article><article><span>LIVE viewers</span><strong>{count(m.live_unique_viewers_30d)}</strong></article></div>
          <section className="panel-card"><span className="eyebrow">TOP CONTENT</span><h3>Post performance</h3>{overview.top_posts.length ? <div className="creator-studio-table-wrap"><table><thead><tr><th>Post</th><th>Views</th><th>Likes</th><th>Comments</th></tr></thead><tbody>{overview.top_posts.map(post=><tr key={post.id}><td>{post.caption || 'Untitled post'}</td><td>{count(post.views)}</td><td>{count(post.likes)}</td><td>{count(post.comments)}</td></tr>)}</tbody></table></div> : <p className="studio-muted">Publish content to start building your performance history.</p>}</section>
          <section className="panel-card"><span className="eyebrow">AUDIENCE</span><h3>Audience demographics</h3><p className="creator-studio-disclaimer">{overview.audience_demographics.message}</p></section>
        </>}
        {tab === 'earnings' && <>
          <div className="creator-studio-metrics">
            <article><span>Available cash earnings</span><strong>{money(e.available_minor,e.currency_code)}</strong><small>Verified and available</small></article>
            <article><span>Pending settlement</span><strong>{money(e.pending_minor,e.currency_code)}</strong><small>Not yet withdrawable</small></article>
            <article><span>Paid out</span><strong>{money(e.paid_minor,e.currency_code)}</strong><small>Recorded provider payouts</small></article>
            <article><span>Gross gift coins</span><strong>{count(e.gift_coins_gross)}</strong><small>Not cash; not withdrawable</small></article>
          </div>
          <section className="panel-card"><span className="eyebrow">REVENUE BREAKDOWN</span><h3>Verified cash by source</h3>{revenue.length ? <div className="creator-studio-table-wrap"><table><thead><tr><th>Source</th><th>Currency</th><th>Available</th><th>Pending</th></tr></thead><tbody>{revenue.map((line,index)=><tr key={line.source_type+'-'+line.currency_code+'-'+index}><td>{titleCase(line.source_type)}</td><td>{line.currency_code}</td><td>{money(line.available_minor,line.currency_code)}</td><td>{money(line.pending_minor,line.currency_code)}</td></tr>)}</tbody></table></div> : <p className="studio-muted">No verified cash settlements have been recorded. Coin gifts remain separate until a settlement provider confirms a cash amount.</p>}</section>
          <section className="panel-card"><span className="eyebrow">VERIFIED EARNINGS LEDGER</span><h3>Financial history</h3>{cashEntries.length?<div className="creator-studio-table-wrap"><table><thead><tr><th>Verified</th><th>Source</th><th>Gross</th><th>Fee</th><th>Net</th><th>Status</th></tr></thead><tbody>{cashEntries.map(item=><tr key={item.id}><td>{new Date(item.verified_at).toLocaleString()}</td><td>{titleCase(item.source_type)}</td><td>{money(item.gross_amount_minor,item.currency_code)}</td><td>{money(item.platform_fee_minor,item.currency_code)}</td><td>{money(item.net_amount_minor,item.currency_code)}</td><td>{titleCase(item.status)}</td></tr>)}</tbody></table></div>:<p className="studio-muted">No verified cash earning entries yet.</p>}</section>
        </>}
        {tab === 'monetization' && <>
          <section className="panel-card"><span className="eyebrow">CREATOR ELIGIBILITY</span><h3>Account standing: {titleCase(overview.monetization.status)}</h3><p className="studio-muted">Applications are checked against real account activity and then reviewed for compliance by Tikora.</p>
            <div className="creator-studio-requirements">
              <div><span>Followers</span><strong>{count(m.followers)} / {count(req?.minimum_followers ?? 0)}</strong></div>
              <div><span>Published posts</span><strong>{count(m.published_posts)} / {count(req?.minimum_published_posts ?? 0)}</strong></div>
              <div><span>Views in last 30 days</span><strong>{count(m.views_30d)} / {count(req?.minimum_views_30d ?? 0)}</strong></div>
              <div><span>Account age</span><strong>{count(req?.account_age_days ?? 0)} / {count(req?.minimum_account_age_days ?? 0)} days</strong></div>
            </div>
            {overview.monetization.compliance_status === 'flagged' && <p className="creator-studio-error">Your application requires additional compliance review.</p>}
            {overview.monetization.review_note && <p className="creator-studio-disclaimer">Review note: {overview.monetization.review_note}</p>}
            {overview.monetization.status === 'not_applied' || overview.monetization.status === 'rejected'
              ? <><label className="creator-studio-label">Application note<textarea value={applicationNote} onChange={event=>setApplicationNote(event.target.value)} maxLength={1000} placeholder="Tell Tikora about your creator activity and monetisation plans." /></label><button type="button" className="button button-primary" disabled={!overview.monetization.eligible || busy} onClick={() => void apply()}>{busy?'Submitting…':'Apply for monetisation review'}</button>{!overview.monetization.eligible && <p className="creator-studio-disclaimer">You have not met every activity requirement yet.</p>}</>
              : <p className="creator-studio-disclaimer">Your application status is managed by Tikora compliance. Cash earnings and payout access remain subject to verified settlements and payout-provider approval.</p>}
          </section>
        </>}
        {tab === 'payouts' && <>
          <section className="panel-card"><span className="eyebrow">PAYOUT MANAGEMENT</span><h3>Request a payout</h3><p className="creator-studio-disclaimer">Requests are limited to verified available cash earnings. Tikora must configure and verify a payout provider before funds can be sent.</p>
            <div className="creator-studio-stat-row"><span>Available balance</span><strong>{money(e.available_minor,e.currency_code)}</strong></div>
            <label className="creator-studio-label">Amount ({e.currency_code})<input type="number" min="0.01" step="0.01" value={payoutAmount} onChange={event=>setPayoutAmount(event.target.value)} /></label>
            <button type="button" className="button button-primary" disabled={busy || overview.monetization.status!=='approved' || e.available_minor <= 0 || !payoutAmount} onClick={() => void requestPayout()}>{busy?'Submitting…':'Submit payout request'}</button>
          </section>
          <section className="panel-card"><span className="eyebrow">FINANCIAL HISTORY</span><h3>Payout requests</h3>{payouts.length ? <div className="creator-studio-table-wrap"><table><thead><tr><th>Requested</th><th>Amount</th><th>Status</th><th>Provider reference</th></tr></thead><tbody>{payouts.map(item=><tr key={item.id}><td>{new Date(item.requested_at).toLocaleString()}</td><td>{money(item.amount_minor,item.currency_code)}</td><td><span className={'creator-payout-status '+item.status}>{titleCase(item.status)}</span></td><td>{item.provider_payout_id || 'Awaiting provider processing'}</td></tr>)}</tbody></table></div> : <p className="studio-muted">No payout requests yet.</p>}</section>
        </>}
      </> : <section className="panel-card">Creator Studio data is not available.</section>}
  </div>
}
