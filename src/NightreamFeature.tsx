import { useState } from 'react'
import './nightream.css'

type NightreamFeatureProps = {
  userId: string | null
  isAdmin: boolean
  onClose: () => void
}

type GateStep = 'intro' | 'verification-unavailable' | 'denied'

const sections = [
  { id: 'discover', label: 'Discover', detail: 'Approved adult creators and entertainment' },
  { id: 'live', label: 'Live', detail: 'Verified-host online performances' },
  { id: 'creators', label: 'Creators', detail: 'Creator profiles, memberships and galleries' },
  { id: 'education', label: 'Sex education', detail: 'Clinical anatomy, reproductive health and wellness' },
  { id: 'dating', label: 'Connections', detail: 'Consensual adult social discovery' },
  { id: 'wellness', label: 'Wellness shop', detail: 'Safety-reviewed sexual wellness products' },
  { id: 'safety', label: 'Safety centre', detail: 'Consent, privacy, reporting and support' },
] as const

export default function NightreamFeature({ userId, isAdmin, onClose }: NightreamFeatureProps) {
  const [gateStep, setGateStep] = useState<GateStep>('intro')
  const [selectedSection, setSelectedSection] = useState<(typeof sections)[number]['id']>('discover')

  const chooseYes = () => {
    // Fail closed until a trusted, jurisdiction-approved age-assurance provider
    // is configured and its server-side verification result is available.
    setGateStep('verification-unavailable')
  }

  const chooseNo = () => {
    setGateStep('denied')
    onClose()
  }

  return (
    <div className="nightream-shell">
      <header className="nightream-topbar">
        <button className="nightream-brand" type="button" onClick={() => setGateStep('intro')} aria-label="Nightream home">
          <span className="nightream-brand-mark">N</span>
          <span><strong>NIGHTREAM</strong><small>ADULT ENTERTAINMENT · WELLNESS</small></span>
        </button>
        <div className="nightream-topbar-meta">
          <span className="nightream-adult-pill">18+ ONLY</span>
          <button type="button" className="nightream-exit" onClick={onClose}>Exit Nightream</button>
        </div>
      </header>

      {gateStep === 'intro' && (
        <main className="nightream-gate">
          <div className="nightream-gate-glow" aria-hidden="true" />
          <div className="nightream-gate-card">
            <span className="nightream-kicker">PRIVATE · VERIFIED · ADULTS ONLY</span>
            <div className="nightream-monogram" aria-hidden="true">N</div>
            <h1>Welcome to <span>Nightream</span></h1>
            <p className="nightream-lead">A dedicated destination for adult creator entertainment, live experiences, social connections and sexual wellness education.</p>
            <div className="nightream-age-question">
              <strong>Are you 18 years of age or older?</strong>
              <span>You must meet the platform's minimum age requirement and complete independent age verification before accessing any adult area.</span>
            </div>
            <div className="nightream-gate-actions">
              <button type="button" className="nightream-button nightream-button-primary" onClick={chooseYes}>Yes, I am 18 or older</button>
              <button type="button" className="nightream-button nightream-button-secondary" onClick={chooseNo}>No, exit</button>
            </div>
            <div className="nightream-gate-footnote">
              Selecting Yes is not proof of age. Nightream will not unlock content based on self-declaration alone.
            </div>
          </div>
          <div className="nightream-trust-row">
            <span> <b>✓</b> Consent-first standards</span>
            <span> <b>✓</b> Verified adult creators</span>
            <span> <b>✓</b> Privacy by design</span>
          </div>
        </main>
      )}

      {gateStep === 'verification-unavailable' && (
        <main className="nightream-gate">
          <section className="nightream-gate-card nightream-status-card" role="alert">
            <span className="nightream-status-icon">⌁</span>
            <span className="nightream-kicker">AGE ASSURANCE REQUIRED</span>
            <h1>Verification is not available yet</h1>
            <p className="nightream-lead">Nightream is locked because a trusted age-verification provider has not been configured and approved for the countries in which the service may operate.</p>
            <div className="nightream-security-note">
              <strong>Your access has not been granted.</strong>
              <span>No adult media, creator profiles, galleries, live rooms or social discovery are exposed by this screen.</span>
            </div>
            <button type="button" className="nightream-button nightream-button-primary" onClick={() => setGateStep('intro')}>Return to age confirmation</button>
            <button type="button" className="nightream-text-button" onClick={onClose}>Exit to TIKORA</button>
          </section>
        </main>
      )}

      {gateStep === 'denied' && (
        <main className="nightream-gate">
          <section className="nightream-gate-card nightream-status-card">
            <h1>Access denied</h1>
            <p className="nightream-lead">Nightream is available only to adults who meet the platform's minimum age and verification requirements.</p>
            <button type="button" className="nightream-button nightream-button-primary" onClick={onClose}>Return to TIKORA</button>
          </section>
        </main>
      )}

      {isAdmin && (
        <aside className="nightream-admin-hint">
          <strong>Administrator note</strong>
          <span>Age assurance, regional legal approval, performer consent, moderation and payment-provider approval must be connected server-side before this feature can be enabled.</span>
        </aside>
      )}

      <footer className="nightream-footer">
        <span>Nightream is an 18+ TIKORA feature.</span>
        <span>Shared account session · Separate Nightream profile and privacy controls</span>
        <span className="nightream-user-ref">{userId ? 'Signed in to TIKORA' : 'TIKORA sign-in required'}</span>
      </footer>
    </div>
  )
}
