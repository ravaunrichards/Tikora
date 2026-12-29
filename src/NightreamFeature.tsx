import { useEffect, useState } from 'react'
import { isAtLeast18, normalizeDateOfBirth } from './lib/age'
import './nightream.css'

type NightreamFeatureProps = {
  userId: string | null
  isAdmin: boolean
  dateOfBirth: string
  onClose: () => void
  onOpenSettings: () => void
}

type GateStep = 'intro' | 'dob-required' | 'underage' | 'verification-required' | 'granted' | 'denied'

type AdminArea = 'overview' | 'members' | 'creators' | 'media' | 'live' | 'moderation' | 'verification' | 'settings'
const adminAreas: { id: AdminArea; label: string; icon: string; description: string }[] = [
  { id: 'overview', label: 'Overview', icon: '⌂', description: 'Nightream platform overview and operational status.' },
  { id: 'members', label: 'Members', icon: '♙', description: 'Member accounts, access eligibility and account support.' },
  { id: 'creators', label: 'Creators', icon: '✦', description: 'Creator onboarding, profiles, consent records and status.' },
  { id: 'media', label: 'Media library', icon: '▧', description: 'Media inventory, access controls and content lifecycle.' },
  { id: 'live', label: 'LIVE operations', icon: '◉', description: 'Live rooms, host permissions, guest access and stream status.' },
  { id: 'moderation', label: 'Moderation & reports', icon: '⚑', description: 'Reports, review queues, enforcement and audit history.' },
  { id: 'verification', label: 'Verification', icon: '✓', description: 'Age assurance, identity checks, performer verification and consent.' },
  { id: 'settings', label: 'Platform settings', icon: '⚙', description: 'Nightream policies, feature availability and service configuration.' },
]

export default function NightreamFeature({ userId, isAdmin, dateOfBirth, onClose, onOpenSettings }: NightreamFeatureProps) {
  const [gateStep, setGateStep] = useState<GateStep>(isAdmin ? 'granted' : 'intro')
  const [adminArea, setAdminArea] = useState<AdminArea>('overview')

  useEffect(() => {
    // The TIKORA owner/admin role is resolved from the authenticated admin grant.
    // Admins bypass the member age gate; ordinary accounts never inherit this.
    if (isAdmin) setGateStep('granted')
  }, [isAdmin])

  const chooseYes = () => {
    if (isAdmin) {
      setGateStep('granted')
      return
    }
    const normalized = normalizeDateOfBirth(dateOfBirth)
    if (!normalized) {
      setGateStep('dob-required')
      return
    }
    setGateStep(isAtLeast18(normalized) ? 'verification-required' : 'underage')
  }

  const chooseNo = () => {
    setGateStep('denied')
    onClose()
  }

  return (
    <div className="nightream-shell">
      <header className="nightream-topbar">
        <button className="nightream-brand" type="button" onClick={() => setGateStep(isAdmin ? 'granted' : 'intro')} aria-label="Nightream home">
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
            <span className="nightream-kicker">AGE-RESTRICTED · CONSENT-FIRST</span>
            <div className="nightream-monogram" aria-hidden="true">N</div>
            <h1>Welcome to <span>Nightream</span></h1>
            <p className="nightream-lead">A dedicated destination for adult creator entertainment, live experiences, social connections and sexual wellness education.</p>
            <div className="nightream-age-question">
              <strong>Are you 18 years of age or older?</strong>
              <span>TIKORA checks your saved date of birth for basic 18+ eligibility. This self-reported date does not verify your identity or unlock member access.</span>
            </div>
            <div className="nightream-gate-actions">
              <button type="button" className="nightream-button nightream-button-primary" onClick={chooseYes}>Yes, I am 18 or older</button>
              <button type="button" className="nightream-button nightream-button-secondary" onClick={chooseNo}>No, exit</button>
            </div>
            <div className="nightream-gate-footnote">
              A saved date of birth is self-reported account data—not independent age assurance. Member access stays locked until a trusted verification provider returns a valid server-verified result.
            </div>
          </div>
          <div className="nightream-trust-row">
            <span><b>✓</b> Consent-first standards</span>
            <span><b>✓</b> 18+ account eligibility check</span>
            <span><b>✓</b> Privacy by design</span>
          </div>
        </main>
      )}

      {gateStep === 'dob-required' && (
        <main className="nightream-gate">
          <section className="nightream-gate-card nightream-status-card" role="alert">
            <span className="nightream-kicker">DATE OF BIRTH REQUIRED</span>
            <h1>Add your date of birth</h1>
            <p className="nightream-lead">Your TIKORA account does not have a valid date of birth yet. Add it in Settings & Privacy, then reopen Nightream.</p>
            <button type="button" className="nightream-button nightream-button-primary" onClick={onOpenSettings}>Open date-of-birth settings</button>
            <button type="button" className="nightream-text-button" onClick={onClose}>Exit to TIKORA</button>
          </section>
        </main>
      )}

      {gateStep === 'underage' && (
        <main className="nightream-gate">
          <section className="nightream-gate-card nightream-status-card" role="alert">
            <span className="nightream-kicker">18+ ACCESS ONLY</span>
            <h1>Nightream is not available for this account</h1>
            <p className="nightream-lead">The date of birth saved to this TIKORA account does not meet the minimum age requirement. Access remains blocked.</p>
            <button type="button" className="nightream-button nightream-button-primary" onClick={onClose}>Return to TIKORA</button>
          </section>
        </main>
      )}

      {gateStep === 'granted' && isAdmin && (
        <main className="nightream-admin-workspace">
          <aside className="nightream-admin-sidebar">
            <div className="nightream-admin-identity"><span className="nightream-admin-avatar">N</span><div><strong>Nightream</strong><small>OWNER ADMINISTRATION</small></div></div>
            <div className="nightream-admin-nav-label">WORKSPACE</div>
            <nav aria-label="Nightream administration">
              {adminAreas.map((area) => <button key={area.id} type="button" className={adminArea === area.id ? 'nightream-admin-nav-item active' : 'nightream-admin-nav-item'} onClick={() => setAdminArea(area.id)}><span>{area.icon}</span>{area.label}</button>)}
            </nav>
            <button type="button" className="nightream-admin-exit" onClick={onClose}>← Back to TIKORA</button>
          </aside>
          <section className="nightream-admin-main">
            <div className="nightream-admin-main-top"><div><span className="nightream-kicker">TIKORA · NIGHTREAM</span><h1>Administrator workspace</h1><p>Owner-level entry to Nightream administration. Your admin session bypasses the member age gate.</p></div><span className="nightream-owner-badge">✓ OWNER SUPER ADMIN</span></div>
            <div className="nightream-admin-current"><span>{adminAreas.find((area) => area.id === adminArea)?.icon}</span><div><strong>{adminAreas.find((area) => area.id === adminArea)?.label}</strong><small>{adminAreas.find((area) => area.id === adminArea)?.description}</small></div></div>
            {adminArea === 'overview' ? <>
              <div className="nightream-admin-stats">
                <article><small>ADMIN ACCESS</small><strong>GRANTED</strong><span>Owner role confirmed</span></article>
                <article><small>MEMBER AGE GATE</small><strong>BYPASSED</strong><span>For this admin session only</span></article>
                <article><small>CREATOR / MEDIA</small><strong>NOT DEPLOYED</strong><span>Service implementation pending</span></article>
                <article><small>LIVE OPERATIONS</small><strong>NOT DEPLOYED</strong><span>Live authorization pending</span></article>
              </div>
              <div className="nightream-admin-section"><h2>Administration modules</h2><p>Choose any module from the left navigation. The owner workspace is available independently of member age confirmation.</p><div className="nightream-admin-module-grid">{adminAreas.filter((area) => area.id !== 'overview').map((area) => <button key={area.id} type="button" onClick={() => setAdminArea(area.id)}><span>{area.icon}</span><strong>{area.label}</strong><small>{area.description}</small><em>Open module →</em></button>)}</div></div>
            </> : <div className="nightream-admin-section nightream-admin-module-detail"><span className="nightream-kicker">OWNER ADMIN MODULE</span><h2>{adminAreas.find((area) => area.id === adminArea)?.label}</h2><p>{adminAreas.find((area) => area.id === adminArea)?.description}</p><div className="nightream-admin-unavailable"><strong>Module is visible to the owner administrator.</strong><span>The Nightream service API and data controls for this module have not yet been implemented or deployed. This workspace does not pretend member records, media, live rooms or moderation actions are available before their backend and security controls are ready.</span></div><button type="button" className="nightream-button nightream-button-secondary" onClick={() => setAdminArea('overview')}>← Back to overview</button></div>}
            <div className="nightream-admin-footnote">Signed in with the TIKORA owner administrator grant · No member age verification required for this administrator session.</div>
          </section>
        </main>
      )}
      {gateStep === 'verification-required' && !isAdmin && (
        <main className="nightream-member-shell" aria-label="Nightream member access shell">
          <aside className="nightream-member-rail">
            <div className="nightream-member-brand"><span>N</span><div><strong>NIGHTREAM</strong><small>YOUR ADULT WELLNESS SPACE</small></div></div>
            <nav aria-label="Nightream sections">
              {[
                ['⌂', 'Discover'], ['▷', 'Videos'], ['◉', 'LIVE'], ['✦', 'Creators'],
                ['♡', 'Connections'], ['＋', 'Learn'], ['▧', 'Library'], ['◇', 'Guides'],
              ].map(([icon, label]) => <span key={label} className="nightream-member-nav-item" aria-disabled="true"><b>{icon}</b>{label}<i>Locked</i></span>)}
            </nav>
            <div className="nightream-member-rail-note">Member features unlock only after independent age assurance and regional approval.</div>
          </aside>
          <section className="nightream-member-main">
            <div className="nightream-member-topline"><span className="nightream-kicker">TIKORA · NIGHTREAM</span><button type="button" className="nightream-exit" onClick={onClose}>Exit Nightream</button></div>
            <section className="nightream-member-hero">
              <div><span className="nightream-kicker">PRELIMINARY DOB CHECK ONLY · PRIVATE · CONSENT-FIRST · 18+</span><h1>Your space.<br/><em>Your boundaries.</em></h1><p>Explore the Nightream experience preview. Member features remain securely locked until independent age assurance and the required regional safeguards are active.</p></div>
              <div className="nightream-member-hero-mark" aria-hidden="true">N</div>
            </section>
            <section className="nightream-member-access-status" role="status">
              <span className="nightream-member-lock" aria-hidden="true">⌑</span>
              <div><strong>Independent age verification required</strong><p>Member access remains locked. Your saved date of birth is only a preliminary eligibility check and does not verify your identity or unlock member content. A trusted, jurisdiction-approved age-assurance provider and server-side authorization are not yet configured.</p></div>
              <span className="nightream-member-status-pill">ACCESS LOCKED</span>
            </section>
            <div className="nightream-member-section-heading"><div><span className="nightream-kicker">THE NIGHTREAM EXPERIENCE</span><h2>Explore what’s being prepared</h2></div><span>Preview only</span></div>
            <div className="nightream-member-feature-grid">
              {[
                ['▷','Video library','Creator-published media with verified consent and access controls.'],
                ['◉','LIVE experiences','Moderated live rooms with host, guest and audience safeguards.'],
                ['✦','Creator spaces','Creator profiles, verified identity and transparent consent settings.'],
                ['♡','Connections','Privacy-first social discovery with reporting and blocking controls.'],
                ['＋','Sexual wellness','Educational resources reviewed for accuracy and safety.'],
                ['▧','Private library','A personal collection with private storage and controlled sharing.'],
              ].map(([icon, title, description]) => <article key={title} className="nightream-member-feature-card"><span>{icon}</span><div><strong>{title}</strong><p>{description}</p></div><small><b>⌑</b> Locked</small></article>)}
            </div>
            <div className="nightream-member-bottom-note"><strong>Safety before access</strong><span>Adult media, dating, creator monetization, payments and LIVE are not active. No content or member records are exposed in this preview.</span></div>
            <button type="button" className="nightream-button nightream-button-secondary nightream-member-return" onClick={onClose}>← Return to TIKORA</button>
          </section>
        </main>
      )}
      {gateStep === 'denied' && (
        <main className="nightream-gate">
          <section className="nightream-gate-card nightream-status-card">
            <h1>Access denied</h1>
            <p className="nightream-lead">Nightream is available only to adults who meet the platform's minimum age requirement.</p>
            <button type="button" className="nightream-button nightream-button-primary" onClick={onClose}>Return to TIKORA</button>
          </section>
        </main>
      )}

      <footer className="nightream-footer">
        <span>Nightream is an 18+ TIKORA feature.</span>
        <span>Shared TIKORA session · date of birth is kept in the account's private authentication metadata</span>
        <span className="nightream-user-ref">{userId ? 'Signed in to TIKORA' : 'TIKORA sign-in required'}</span>
      </footer>
    </div>
  )
}
