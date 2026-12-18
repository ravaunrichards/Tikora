import { useState } from 'react'
import { useSavedState } from './lib/storage'
import { TikoraIcon3D } from './TikoraIcon3D'

type BusinessProfileData = {
  businessName: string
  category: string
  website: string
  contactEmail: string
  description: string
}

type PromotionDraft = {
  postId: string
  objective: 'Video views' | 'Profile visits' | 'Website clicks'
  dailyBudget: number
  durationDays: number
}

type PromotionPost = { id: string; title: string }

export function BusinessAccount() {
  const [profile, setProfile] = useSavedState<BusinessProfileData>('tikora.business.profile', {
    businessName: '',
    category: 'Creator / Personal brand',
    website: '',
    contactEmail: '',
    description: '',
  })
  const update = <K extends keyof BusinessProfileData,>(key: K, value: BusinessProfileData[K]) => setProfile((current) => ({ ...current, [key]: value }))
  return (
    <div className="page-stack">
      <div className="page-heading"><div><div className="eyebrow">CREATION & BUSINESS TOOLS</div><h1>Business Center</h1><p>Set up the business identity connected to your Tikora presence.</p></div></div>
      <section className="panel-card business-profile-panel">
        <div className="section-heading-row compact"><div><div className="eyebrow">BUSINESS PROFILE</div><h2>Business details</h2></div><span className="period-chip">Saved on this device</span></div>
        <label className="field-label" htmlFor="tikora-business-name">Business or brand name</label>
        <input id="tikora-business-name" className="text-field" value={profile.businessName} maxLength={80} onChange={(event) => update('businessName', event.target.value)} placeholder="Your business name" />
        <label className="field-label" htmlFor="tikora-business-category">Business category</label>
        <select id="tikora-business-category" className="text-field" value={profile.category} onChange={(event) => update('category', event.target.value)}>
          {['Creator / Personal brand','Retail & shopping','Food & beverage','Beauty & wellness','Education','Entertainment','Technology','Professional services','Other'].map((category) => <option key={category}>{category}</option>)}
        </select>
        <label className="field-label" htmlFor="tikora-business-website">Website</label>
        <input id="tikora-business-website" className="text-field" type="url" value={profile.website} maxLength={200} onChange={(event) => update('website', event.target.value)} placeholder="https://example.com" />
        <label className="field-label" htmlFor="tikora-business-email">Business contact email</label>
        <input id="tikora-business-email" className="text-field" type="email" value={profile.contactEmail} maxLength={254} onChange={(event) => update('contactEmail', event.target.value)} placeholder="hello@example.com" />
        <label className="field-label" htmlFor="tikora-business-description">Business description</label>
        <textarea id="tikora-business-description" className="text-area" value={profile.description} maxLength={500} rows={4} onChange={(event) => update('description', event.target.value)} placeholder="Describe what your business offers." />
        <p className="studio-note">This is a local business-profile draft. It is not yet published, searchable or synchronized to a business account on the Tikora server.</p>
      </section>
    </div>
  )
}

export function BusinessSuite({
  grossGiftCoins,
  giftTransactions,
  walletCoins,
  walletSynced,
  postCount,
  onOpenStudio,
  onOpenWallet,
  onOpenActivity,
}: {
  grossGiftCoins: number
  giftTransactions: number
  walletCoins: number
  walletSynced: boolean
  postCount: number
  onOpenStudio: () => void
  onOpenWallet: () => void
  onOpenActivity: () => void
}) {
  return (
    <div className="page-stack">
      <div className="page-heading"><div><div className="eyebrow">CREATION & BUSINESS TOOLS</div><h1>Business Suite</h1><p>A single place for creator operations and the account activity Tikora currently tracks.</p></div></div>
      <div className="business-metric-grid">
        <article className="business-metric-card"><span><TikoraIcon3D name="wallet" size={23} /></span><strong>{walletSynced ? walletCoins.toLocaleString() : '—'}</strong><small>{walletSynced ? 'Synced wallet coins' : 'Wallet not synchronized'}</small></article>
        <article className="business-metric-card"><span><TikoraIcon3D name="sparkles" size={23} /></span><strong>{grossGiftCoins.toLocaleString()}</strong><small>Gross LIVE gift coins</small></article>
        <article className="business-metric-card"><span><TikoraIcon3D name="gift" size={23} /></span><strong>{giftTransactions.toLocaleString()}</strong><small>Recorded gift transactions</small></article>
        <article className="business-metric-card"><span><TikoraIcon3D name="video" size={23} /></span><strong>{postCount.toLocaleString()}</strong><small>Posts available in this session</small></article>
      </div>
      <section className="panel-card">
        <div className="section-heading-row compact"><div><div className="eyebrow">OPERATIONS</div><h2>Manage your creator business</h2></div><span className="period-chip">Tikora tools</span></div>
        <div className="business-action-grid">
          <button type="button" onClick={onOpenStudio}><span><TikoraIcon3D name="studio" size={23} /></span><strong>Tikora Studio</strong><small>Create, edit and prepare content.</small></button>
          <button type="button" onClick={onOpenWallet}><span><TikoraIcon3D name="wallet" size={23} /></span><strong>Balance</strong><small>Review your wallet and payment options.</small></button>
          <button type="button" onClick={onOpenActivity}><span><TikoraIcon3D name="notifications" size={23} /></span><strong>Activity Center</strong><small>Review account activity and updates.</small></button>
        </div>
      </section>
      <p className="studio-note">Only the wallet and gift-ledger figures above are drawn from existing Tikora state. Broader audience analytics, sales, orders, ad performance and team management are not active services in this repository yet.</p>
    </div>
  )
}

export function Promote({ posts }: { posts: PromotionPost[] }) {
  const [draft, setDraft] = useSavedState<PromotionDraft>('tikora.promote.draft', {
    postId: posts[0]?.id ?? '',
    objective: 'Video views',
    dailyBudget: 10,
    durationDays: 3,
  })
  const [savedMessage, setSavedMessage] = useState('')
  const availablePosts = posts.length ? posts : [{ id: '', title: 'No published posts available' }]
  function saveDraft() {
    if (!draft.postId || !posts.some((post) => post.id === draft.postId)) {
      setSavedMessage('Choose an available post before saving this draft.')
      return
    }
    setSavedMessage('Promotion draft saved on this device. No payment or campaign has been started.')
  }
  return (
    <div className="page-stack">
      <div className="page-heading"><div><div className="eyebrow">CREATION & BUSINESS TOOLS</div><h1>Promote</h1><p>Prepare a promotion plan for one of your Tikora posts.</p></div></div>
      <section className="panel-card promote-draft-panel">
        <div className="section-heading-row compact"><div><div className="eyebrow">CAMPAIGN PLANNER</div><h2>Promotion draft</h2></div><span className="period-chip">Draft only</span></div>
        <label className="field-label" htmlFor="promote-post">Choose a post</label>
        <select id="promote-post" className="text-field" value={draft.postId} disabled={!posts.length} onChange={(event) => { setDraft((current) => ({ ...current, postId: event.target.value })); setSavedMessage('') }}>
          {availablePosts.map((post) => <option key={post.id} value={post.id}>{post.title}</option>)}
        </select>
        <label className="field-label" htmlFor="promote-objective">Promotion objective</label>
        <select id="promote-objective" className="text-field" value={draft.objective} onChange={(event) => { setDraft((current) => ({ ...current, objective: event.target.value as PromotionDraft['objective'] })); setSavedMessage('') }}>
          <option>Video views</option><option>Profile visits</option><option>Website clicks</option>
        </select>
        <div className="promote-budget-grid">
          <div><label className="field-label" htmlFor="promote-budget">Planning budget (units/day)</label><input id="promote-budget" className="text-field" type="number" min={1} max={10000} step={1} value={draft.dailyBudget} onChange={(event) => { setDraft((current) => ({ ...current, dailyBudget: Math.max(1, Math.min(10000, Number(event.target.value) || 1)) })); setSavedMessage('') }} /></div>
          <div><label className="field-label" htmlFor="promote-days">Duration (days)</label><input id="promote-days" className="text-field" type="number" min={1} max={30} value={draft.durationDays} onChange={(event) => { setDraft((current) => ({ ...current, durationDays: Math.max(1, Math.min(30, Number(event.target.value) || 1)) })); setSavedMessage('') }} /></div>
        </div>
        <button type="button" className="button button-primary full-button" disabled={!posts.length} onClick={saveDraft}>Save promotion draft</button>
        {savedMessage && <p className="promotion-save-status" role="status">{savedMessage}</p>}
      </section>
      <div className="account-tool-warning"><strong>Campaign publishing is not enabled.</strong> Tikora does not yet have an advertising account, billing integration, audience targeting service or campaign API. This tool stores a local planning draft only and will not charge you or launch an ad.</div>
    </div>
  )
}
