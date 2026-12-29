import { useState } from 'react'

type NightreamMemberWorkspaceProps = {
  userId: string | null
  isAdmin?: boolean
  onSwitchToAdmin?: () => void
  onClose: () => void
  onOpenSettings: () => void
}

type MemberArea = 'discover' | 'videos' | 'live' | 'creators' | 'connections' | 'learn' | 'library' | 'guides' | 'profile'

const navigation: { id: MemberArea; label: string; icon: string; locked?: boolean }[] = [
  { id: 'discover', label: 'Discover', icon: '⌂' },
  { id: 'videos', label: 'Videos', icon: '▷', locked: true },
  { id: 'live', label: 'LIVE', icon: '◉', locked: true },
  { id: 'creators', label: 'Creators', icon: '✦', locked: true },
  { id: 'connections', label: 'Connections', icon: '♡', locked: true },
  { id: 'learn', label: 'Learn', icon: '＋' },
  { id: 'library', label: 'Library', icon: '▧', locked: true },
  { id: 'guides', label: 'Guides', icon: '◇' },
  { id: 'profile', label: 'My account', icon: '○' },
]

const guides = [
  { id: 'consent', title: 'Consent and personal boundaries', summary: 'Consent should be clear, voluntary, informed and reversible.', body: 'A healthy boundary is one you can communicate without pressure. Consent can be changed or withdrawn at any time. Respect a no, a pause, or a request to stop. Never record, share or publish another person’s image or conversation without their permission.' },
  { id: 'privacy', title: 'Protecting your digital privacy', summary: 'Keep account access, personal details and private conversations secure.', body: 'Use a unique password, protect your sign-in methods and avoid sharing identity documents in chats. Review privacy settings regularly. Be cautious with requests for money, personal contact details or off-platform conversations.' },
  { id: 'safety', title: 'Safer online connections', summary: 'Recognize pressure, impersonation and suspicious requests.', body: 'Take time to verify who you are communicating with. Do not let anyone rush you into sharing private information or images. Block and report accounts that threaten, impersonate or pressure you. Never arrange paid in-person sexual services through this platform.' },
  { id: 'reporting', title: 'Reporting and getting support', summary: 'Know what to do when content or conduct makes you feel unsafe.', body: 'Save relevant details without redistributing harmful material. Use platform reporting tools when available and seek help from a trusted person or appropriate local support service when you feel at risk. Urgent threats should be reported to local emergency services.' },
]

export default function NightreamMemberWorkspace({ userId, isAdmin = false, onSwitchToAdmin, onClose, onOpenSettings }: NightreamMemberWorkspaceProps) {
  const [activeArea, setActiveArea] = useState<MemberArea>('discover')
  const [openGuide, setOpenGuide] = useState<string | null>(null)
  const activeItem = navigation.find((item) => item.id === activeArea)

  const openArea = (area: MemberArea) => {
    setActiveArea(area)
    setOpenGuide(null)
  }

  return (
    <main className="nightream-member-workspace" aria-label="Nightream member workspace">
      <aside className="nightream-member-sidebar">
        <div className="nightream-member-brand">
          <span>N</span>
          <div><strong>NIGHTREAM</strong><small>YOUR SPACE · YOUR BOUNDARIES</small></div>
        </div>
        <div className="nightream-member-nav-caption">YOUR NIGHTREAM</div>
        <nav aria-label="Nightream navigation">
          {navigation.map((item) => (
            <button
              key={item.id}
              type="button"
              className={activeArea === item.id ? 'nightream-member-nav-item active' : 'nightream-member-nav-item'}
              onClick={() => openArea(item.id)}
              aria-current={activeArea === item.id ? 'page' : undefined}
            >
              <span>{item.icon}</span>
              <b>{item.label}</b>
              {item.locked && !isAdmin && <small>Restricted</small>}
            </button>
          ))}
        </nav>
        {isAdmin ? (
          <div className="nightream-member-sidebar-note nightream-owner-member-note">
            <strong>Owner interface</strong>
            <span>All Nightream areas are visible in owner mode. Backend-dependent services are clearly identified until their operational integrations are deployed.</span>
          </div>
        ) : (
          <div className="nightream-member-sidebar-note">
            <strong>Safety comes first</strong>
            <span>Adult media and LIVE remain restricted until independent age assurance and server-side safeguards are active.</span>
          </div>
        )}
      </aside>

      <section className="nightream-member-content">
        <header className="nightream-member-header">
          <div><span className="nightream-kicker">TIKORA · NIGHTREAM</span><p>{activeItem?.label ?? 'Discover'}</p></div>
          <div className="nightream-member-header-actions">
            <span className="nightream-member-session">● TIKORA account connected</span>
            {isAdmin && onSwitchToAdmin && <button type="button" className="nightream-view-switch" onClick={onSwitchToAdmin}>← Switch to administrator</button>}
            <button type="button" className="nightream-exit" onClick={onClose}>Exit Nightream</button>
          </div>
        </header>

        {activeArea === 'discover' && (
          <>
            <section className="nightream-member-welcome">
              <div>
                <span className="nightream-kicker">WELCOME TO YOUR NIGHTREAM WORKSPACE</span>
                <h1>Your space.<br /><em>Your boundaries.</em></h1>
                <p>Your Nightream workspace is open. Explore safety and wellness resources, manage your account, and see which services are available.</p>
                <div className="nightream-member-welcome-actions">
                  <button type="button" className="nightream-button nightream-button-primary" onClick={() => openArea('learn')}>Explore wellness resources</button>
                  <button type="button" className="nightream-button nightream-button-secondary" onClick={() => openArea('profile')}>My account</button>
                </div>
              </div>
              <div className="nightream-member-welcome-mark" aria-hidden="true">N</div>
            </section>
            {!isAdmin && (
              <section className="nightream-member-entry-status" role="status">
                <span aria-hidden="true">✓</span>
                <div><strong>Nightream workspace opened</strong><p>Your saved date of birth passed TIKORA’s preliminary 18+ account-age check. This is not independent age assurance. Adult media, creator publishing, connections and LIVE stay restricted until trusted verification, regional approval and server-side controls are in place.</p></div>
                <b>WORKSPACE OPEN</b>
              </section>
            )}
            {isAdmin && (
              <section className="nightream-member-entry-status nightream-owner-member-status" role="status">
                <span aria-hidden="true">✓</span>
                <div><strong>Owner interface access</strong><p>You can navigate every Nightream section in owner mode. Operational controls and live services are shown only where their secure backend integrations are implemented and deployed.</p></div>
                <b>OWNER ACCESS</b>
              </section>
            )}
            <div className="nightream-member-section-title"><div><span className="nightream-kicker">START HERE</span><h2>Explore Nightream</h2></div><span>Available now</span></div>
            <div className="nightream-member-cards">
              <button type="button" className="nightream-member-card" onClick={() => openArea('learn')}><span>＋</span><strong>Wellness resources</strong><p>Practical information about consent, boundaries and digital wellbeing.</p><em>Explore resources →</em></button>
              <button type="button" className="nightream-member-card" onClick={() => openArea('guides')}><span>◇</span><strong>Safety guides</strong><p>Privacy, safer connections and reporting guidance.</p><em>Read guides →</em></button>
              <button type="button" className="nightream-member-card" onClick={() => openArea('profile')}><span>○</span><strong>Account and privacy</strong><p>Open your TIKORA account settings and review your details.</p><em>Manage account →</em></button>
            </div>
            <div className="nightream-member-section-title"><div><span className="nightream-kicker">SERVICE AVAILABILITY</span><h2>Nightream features</h2></div>{isAdmin ? <span>Owner navigation · all sections visible</span> : <span>Some services remain restricted</span>}</div>
            <div className="nightream-member-service-list">
              {navigation.filter((item) => item.locked).map((item) => <button key={item.id} type="button" onClick={() => openArea(item.id)}><span>{item.icon}</span><div><strong>{item.label}</strong><small>{isAdmin ? 'Open the owner-facing service workspace and implementation status.' : 'Requires independent age assurance and operational safeguards.'}</small></div><b>{isAdmin ? 'Owner view' : 'Restricted'}</b></button>)}
            </div>
          </>
        )}

        {(activeArea === 'learn' || activeArea === 'guides') && (
          <section className="nightream-member-page">
            <div className="nightream-member-page-hero"><span className="nightream-kicker">NIGHTREAM · {activeArea === 'learn' ? 'WELLNESS EDUCATION' : 'PRACTICAL SAFETY'}</span><h1>{activeArea === 'learn' ? 'Knowledge, confidence and care.' : 'Stay informed. Stay in control.'}</h1><p>{activeArea === 'learn' ? 'Straightforward educational resources about consent, communication and digital wellbeing.' : 'Practical steps to protect your privacy and respond to unsafe online behaviour.'}</p></div>
            <div className="nightream-member-guide-list">
              {guides.map((guide) => (
                <article key={guide.id} className="nightream-member-guide">
                  <div><strong>{guide.title}</strong><p>{guide.summary}</p></div>
                  <button type="button" onClick={() => setOpenGuide(openGuide === guide.id ? null : guide.id)} aria-expanded={openGuide === guide.id}>{openGuide === guide.id ? 'Close guide' : 'Read guide'}</button>
                  {openGuide === guide.id && <div className="nightream-member-guide-body">{guide.body}</div>}
                </article>
              ))}
            </div>
          </section>
        )}

        {activeArea === 'profile' && (
          <section className="nightream-member-page">
            <div className="nightream-member-page-hero"><span className="nightream-kicker">ACCOUNT CONNECTION</span><h1>Your TIKORA account.</h1><p>Nightream uses your existing TIKORA sign-in. There is no second Nightream password or separate account to manage.</p></div>
            <div className="nightream-member-account-card"><span>✓</span><div><strong>Shared TIKORA session active</strong><p>{userId ? 'You are signed in through your existing TIKORA account.' : 'A TIKORA sign-in is required to use member features.'}</p></div></div>
            <button type="button" className="nightream-button nightream-button-primary" onClick={onOpenSettings}>Open TIKORA account settings</button>
          </section>
        )}

        {['videos', 'live', 'creators', 'connections', 'library'].includes(activeArea) && !isAdmin && (
          <section className="nightream-member-page">
            <div className="nightream-member-restricted">
              <span aria-hidden="true">⌑</span>
              <span className="nightream-kicker">SERVICE NOT ENABLED</span>
              <h1>{activeItem?.label ?? 'Nightream service'}</h1>
              <p>This area is part of the Nightream workspace, but it cannot be opened yet. Trusted age assurance, regional approval and the required secure backend, moderation and consent controls must be active before this service can be enabled.</p>
              <div><strong>Current state: Restricted</strong><small>No adult media, creator records, private messages, payments or LIVE rooms are loaded here.</small></div>
              <button type="button" className="nightream-button nightream-button-secondary" onClick={() => openArea('discover')}>Return to Discover</button>
            </div>
          </section>
        )}

        {['videos', 'live', 'creators', 'connections', 'library'].includes(activeArea) && isAdmin && (
          <section className="nightream-member-page nightream-owner-service-preview">
            <div className="nightream-member-page-hero">
              <span className="nightream-kicker">OWNER WORKSPACE · NIGHTREAM</span>
              <h1>{activeItem?.label ?? 'Nightream service'}</h1>
              <p>This section is open in the owner-facing interface. You can inspect its navigation and workspace presentation without receiving ordinary-member restriction labels.</p>
            </div>
            <div className="nightream-owner-service-status" role="status">
              <strong>Operational integration status</strong>
              <p>The current repository does not yet contain the production service API and data controls for this area. No member records, private media, live rooms, payments or moderation actions are fabricated or exposed. Connect and verify the required backend before enabling real operations.</p>
            </div>
            <button type="button" className="nightream-button nightream-button-secondary" onClick={() => openArea('discover')}>← Return to Discover</button>
          </section>
        )}
      </section>
    </main>
  )
}
