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

type GateStep = 'intro' | 'dob-required' | 'underage' | 'granted' | 'denied'

export default function NightreamFeature({ userId, isAdmin, dateOfBirth, onClose, onOpenSettings }: NightreamFeatureProps) {
  const [gateStep, setGateStep] = useState<GateStep>(isAdmin ? 'granted' : 'intro')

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
    setGateStep(isAtLeast18(normalized) ? 'granted' : 'underage')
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
              <span>For member access, TIKORA checks the date of birth saved to your account before accepting your confirmation.</span>
            </div>
            <div className="nightream-gate-actions">
              <button type="button" className="nightream-button nightream-button-primary" onClick={chooseYes}>Yes, I am 18 or older</button>
              <button type="button" className="nightream-button nightream-button-secondary" onClick={chooseNo}>No, exit</button>
            </div>
            <div className="nightream-gate-footnote">
              Your saved date of birth is used for an age-eligibility calculation. A self-reported date is not independent identity verification.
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

      {gateStep === 'granted' && (
        <main className="nightream-gate">
          <section className="nightream-gate-card nightream-status-card" role="status">
            <span className="nightream-status-icon">✓</span>
            <span className="nightream-kicker">{isAdmin ? 'OWNER ADMINISTRATOR ACCESS' : '18+ ACCOUNT ELIGIBILITY'}</span>
            <h1>{isAdmin ? 'Administrator access granted' : 'Age eligibility confirmed'}</h1>
            <p className="nightream-lead">{isAdmin
              ? 'Your authenticated TIKORA administrator role bypasses the member age gate. No member age-verification step is required for this administrator session.'
              : 'Your saved date of birth meets the 18+ requirement and your confirmation has been accepted.'}</p>
            <div className="nightream-security-note">
              <strong>Nightream access shell is open.</strong>
              <span>The full creator, media and LIVE services are still being built and are not yet deployed. This gate change does not create missing content services or bypass performer, consent, moderation or legal controls.</span>
            </div>
            <button type="button" className="nightream-button nightream-button-primary" onClick={onClose}>Return to TIKORA</button>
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
