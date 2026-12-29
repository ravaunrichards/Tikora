import { useState } from 'react'
import { useSavedState } from './lib/storage'
import { TikoraIcon3D } from './TikoraIcon3D'
import type { Session } from '@supabase/supabase-js'

type BusinessProfileData = {
  businessName: string
  category: string
  website: string
  contactEmail: string
  description: string
}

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

export { Promote } from './TikoraPromote'
