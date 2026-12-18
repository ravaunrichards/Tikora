import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import './faq.css'
import { TikoraIcon3D } from './TikoraIcon3D'

type FaqItem = {
  id: string
  category: string
  question: string
  answer: string
}

const categories = [
  'All questions',
  'Getting started',
  'Friends & posts',
  'LIVE',
  'Co-host & Multi-Guest',
  'Gifts & Gifter levels',
  'Fan Club & community',
  'Wallet & payments',
]

const faqItems: FaqItem[] = [
  {
    id: 'account',
    category: 'Getting started',
    question: 'How do I create a Tikora account?',
    answer: 'Choose Sign in, then switch to Create account. Enter your display name, username, email address and password. Account creation and sign-in require Tikora to be connected to Supabase Auth.',
  },
  {
    id: 'friends',
    category: 'Friends & posts',
    question: 'Where can I find people I follow?',
    answer: 'Open Friends in the bottom navigation. Following shows the creators you already follow. Discover people lets you browse creators and follow new accounts. In this version, Friends is a following list; it is not a separate mutual-friend request system.',
  },
  {
    id: 'follow',
    category: 'Friends & posts',
    question: 'How do I follow or unfollow a creator?',
    answer: 'Open Friends → Discover people, find the creator and select Follow. Select Following on that creator again to unfollow. When signed in and the backend is configured, Tikora saves follow relationships to your account.',
  },
  {
    id: 'post-audience',
    category: 'Friends & posts',
    question: 'Who can see the posts I publish?',
    answer: 'When creating a post, choose Public, Followers or Only me. Check the selected audience before publishing. Shared media and account-level enforcement depend on the connected Tikora backend and storage policies.',
  },
  {
    id: 'stories',
    category: 'Friends & posts',
    question: 'How long do Stories stay visible?',
    answer: 'Tikora Stories are designed to expire after 24 hours. The server-side expiry and removal of stored media require migration 009 and the scheduled cleanup-expired-stories Edge Function to be deployed and configured.',
  },
  {
    id: 'start-live',
    category: 'LIVE',
    question: 'How do I start a LIVE?',
    answer: 'Select Go LIVE, add a title, choose Camera, Audio only or Mobile gaming, then set your audience and room preferences. Real camera and microphone broadcasting requires a configured Supabase project, deployed livekit-token Edge Function and valid LiveKit server credentials.',
  },
  {
    id: 'live-audience',
    category: 'LIVE',
    question: 'What do the LIVE audience settings mean?',
    answer: 'Public rooms are intended for anyone to watch, Followers rooms are limited to the host’s followers, and Invite only rooms are restricted to permitted participants. Actual access enforcement depends on the room policies in the deployed Supabase migrations.',
  },
  {
    id: 'cohost',
    category: 'Co-host & Multi-Guest',
    question: 'What does Co-host mean on Tikora?',
    answer: 'Co-host means two or more separate hosts share the same LIVE stage. Tikora supports the Duo (Host A vs Host B), Trio, Squad (four hosts) and Team 2v2 arrangements. The selected composition is stored on the LIVE room and enforced by the Co-host backend workflow.',
  },
  {
    id: 'multi-guest',
    category: 'Co-host & Multi-Guest',
    question: 'Is Multi-Guest the same as Co-host?',
    answer: 'No. Co-host is for multiple hosts sharing the stage. Multi-Guest is a separate guest invitation and participation system with its own enablement, capacity, invitations and participant records. Tikora keeps the two workflows separate even though they can use the shared stage-layout picker.',
  },
  {
    id: 'cohost-layouts',
    category: 'Co-host & Multi-Guest',
    question: 'Can I change the LIVE stage layout?',
    answer: 'The stage layout picker includes side-by-side, grid, panel, full-screen, roundtable and spotlight styles from the supplied references. Available layouts are presentation choices; the selected Co-host composition and participant permissions remain controlled separately.',
  },
  {
    id: 'gift-gallery',
    category: 'Gifts & Gifter levels',
    question: 'What is the Gift Gallery?',
    answer: 'The Gift Gallery is Tikora’s searchable virtual-gift catalogue. The repository includes a 1,687-entry snapshot captured on December 14, 2026, with gift names, coin prices, categories and remote artwork references. It is a dated third-party reference snapshot, not a live or official TikTok API.',
  },
  {
    id: 'send-gift',
    category: 'Gifts & Gifter levels',
    question: 'How do I send a gift during a LIVE?',
    answer: 'Open a LIVE room, choose Send a gift, select an available recipient, choose a gift and quantity, then confirm by selecting the gift. A signed-in gift uses Tikora’s send_gift database function to validate and record the wallet debit and gift event. A real send requires an active connected room, a synced wallet and sufficient coins.',
  },
  {
    id: 'gifter-level',
    category: 'Gifts & Gifter levels',
    question: 'How does Gifter Level progression work?',
    answer: 'The Gifter Level Up Program has 50 levels based on cumulative gift coins spent while enrolled. Tikora uses the exact cumulative thresholds in migration 012, sourced from your progression references. Level 50 requires 97,500,000 cumulative gift coins. Earned levels and badges are shown on your profile.',
  },
  {
    id: 'gifter-optout',
    category: 'Gifts & Gifter levels',
    question: 'Can I opt out of the Gifter Level Up Program?',
    answer: 'Yes. Use the Gifter Level Up Program control on your Profile. Opting out preserves your existing progress and earned badges, but new gifts will not add Gifter progression while you are opted out. You can opt in again later.',
  },
  {
    id: 'fan-club',
    category: 'Fan Club & community',
    question: 'Is my Gifter Level the same as a creator Fan Club level?',
    answer: 'No. Gifter Level is your global gifting progression across Tikora. Fan Club membership and supporter progression are creator-specific, so your support level can differ between creators.',
  },
  {
    id: 'league',
    category: 'Fan Club & community',
    question: 'What is the League section?',
    answer: 'League is Tikora’s ranking and competition area. It uses its own league tiers and fragment rules. League scores and rankings are separate from your global Gifter Level and a creator’s Fan Club progression.',
  },
  {
    id: 'wallet',
    category: 'Wallet & payments',
    question: 'Can I buy coins or withdraw gift earnings?',
    answer: 'Coin top-ups, cash conversion, creator payouts and withdrawals are not enabled in the current implementation. The wallet balance is a gift-coin balance. Creator gift summaries show gross gift-coin activity, not cash or a withdrawable amount.',
  },
  {
    id: 'preview',
    category: 'Wallet & payments',
    question: 'Do preview coins or sample activity have real value?',
    answer: 'No. Offline preview coins, sample profiles, sample activity and preview interactions are demonstration data only. They are not real money, cannot be transferred and do not create a payout entitlement.',
  },
  {
    id: 'enigma-avatar',
    category: 'Getting started',
    question: 'What is the Enigma profile avatar?',
    answer: 'Enigma is the masked, purple-hooded profile image supplied in your Temporary-Reference collection. Open Profile → Edit profile, choose Use Enigma avatar, then Save profile. Signed-in accounts save the reference image URL to their Tikora profile.',
  },
  {
    id: 'enigmatic-creed',
    category: 'Gifts & Gifter levels',
    question: 'What is Enigmatic Creed?',
    answer: 'Enigmatic Creed is a named gift in the reference gift catalogue. The 14 December 2026 catalogue snapshot lists it at 4,999 coins. Its gift detail and artwork come from the existing gift catalogue; it is not a separate level or account role.',
  },
  {
    id: 'guardian',
    category: 'LIVE',
    question: 'What is a Guardian on Tikora?',
    answer: 'A Guardian is the weekly, creator-specific viewer title shown in the LIVE Viewer Rankings → Guardian tab. Only Guardian’s Pledge gifts sent to that creator count. The leading eligible viewer at the weekly reset becomes the creator’s next Guardian. Ordinary gifts do not count toward this title.',
  },
  {
    id: 'guardian-pledge',
    category: 'LIVE',
    question: 'Which gift counts toward the Guardian race?',
    answer: 'Only Guardian’s Pledge counts. The supplied gift catalogue lists Guardian’s Pledge at 4,999 coins. Other gifts—including Enigmatic Creed, Guardian Wings and Guardian Rhino—do not add Guardian pledges.',
  },
  {
    id: 'guardian-reset',
    category: 'LIVE',
    question: 'When does the Guardian race reset?',
    answer: 'The Guardian race runs weekly and resets Monday at 00:00 Jamaica time (UTC-5). The top eligible viewer for that creator at the end of the week becomes the next Guardian. The standings are creator-specific.',
  },
  {
    id: 'top-viewer',
    category: 'LIVE',
    question: 'How are LIVE Top Viewers ranked?',
    answer: 'The supplied reference sets 1 point per like (maximum 3 every 10 minutes), 1 point per comment (maximum 3 every 10 minutes), and 1 point per gift coin. Watch time breaks ties when viewers have no points. Hosts and on-stage participants are not counted as viewers.',
  },
  {
    id: 'ranking-privacy',
    category: 'LIVE',
    question: 'Can I hide myself from LIVE viewer rankings?',
    answer: 'Yes. Open LIVE Viewer Rankings → Top viewers and switch off Show me in LIVE rankings. That preference hides your account from both Top Viewer and Guardian standings. The reference also restricts Top Viewer access for viewers under the age threshold in their region; Tikora keeps this ranking locked until trusted age eligibility is verified.',
  },
]

type HelpPanel = 'contact' | 'report' | 'account'
type SupportRequest = {
  id: string
  request_type: string
  category: string
  subject: string
  status: string
  created_at: string
}

const supportCategories = ['Account & sign-in', 'Profile & posts', 'Friends & inbox', 'LIVE & Co-host', 'Gifts & wallet', 'Safety & community', 'Other']
const reportAreas = ['Home feed', 'Friends', 'Create post', 'Inbox', 'Profile', 'LIVE', 'Gift Gallery', 'Wallet', 'Other']

export default function Faq({
  onOpenGiftGallery,
  onOpenProfile,
  onOpenSignIn,
  session,
}: {
  onOpenGiftGallery: () => void
  onOpenProfile: () => void
  onOpenSignIn: () => void
  session: Session | null
}) {
  const [category, setCategory] = useState('All questions')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>('account')
  const [activeHelp, setActiveHelp] = useState<HelpPanel | null>(null)
  const [supportCategory, setSupportCategory] = useState('Account & sign-in')
  const [supportSubject, setSupportSubject] = useState('')
  const [supportMessage, setSupportMessage] = useState('')
  const [supportEmail, setSupportEmail] = useState(session?.user.email ?? '')
  const [reportArea, setReportArea] = useState('Home feed')
  const [reportSteps, setReportSteps] = useState('')
  const [reportSeverity, setReportSeverity] = useState('normal')
  const [supportBusy, setSupportBusy] = useState(false)
  const [supportError, setSupportError] = useState('')
  const [submittedRequest, setSubmittedRequest] = useState<SupportRequest | null>(null)
  const [recentRequests, setRecentRequests] = useState<SupportRequest[]>([])
  const [requestsLoadError, setRequestsLoadError] = useState('')
  const [resetEmail, setResetEmail] = useState(session?.user.email ?? '')
  const [resetBusy, setResetBusy] = useState(false)
  const [resetError, setResetError] = useState('')
  const [resetSuccess, setResetSuccess] = useState('')

  useEffect(() => {
    setSupportEmail(session?.user.email ?? '')
    setResetEmail(session?.user.email ?? '')
  }, [session?.user.email])

  useEffect(() => {
    let active = true
    const client = supabase
    const userId = session?.user.id
    if (!client || !userId) {
      setRecentRequests([])
      setRequestsLoadError('')
      return () => { active = false }
    }
    void client.from('support_requests')
      .select('id, request_type, category, subject, status, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5)
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setRequestsLoadError('Your request history is not available yet. Apply migration 015_help_centre_support_requests.sql to the connected Supabase project.')
          return
        }
        setRecentRequests((data ?? []) as SupportRequest[])
        setRequestsLoadError('')
      })
    return () => { active = false }
  }, [session?.user.id])

  function openHelp(panel: HelpPanel) {
    setActiveHelp(panel)
    setSupportError('')
    setSubmittedRequest(null)
    setResetError('')
    setResetSuccess('')
    if (panel === 'report') {
      setSupportCategory('Other')
      setSupportSubject('')
      setSupportMessage('')
      setReportArea('Home feed')
      setReportSteps('')
      setReportSeverity('normal')
    } else if (panel === 'contact') {
      setSupportCategory('Account & sign-in')
      setSupportSubject('')
      setSupportMessage('')
      setReportSteps('')
    }
  }

  async function submitSupportRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSupportError('')
    setSubmittedRequest(null)
    if (!isSupabaseConfigured || !supabase) {
      setSupportError('Support submission is not connected in this deployment yet. Configure Supabase to send a private support request.')
      return
    }
    if (!session) {
      setSupportError('Sign in to attach this request securely to your Tikora account.')
      return
    }
    if (supportSubject.trim().length < 4 || supportMessage.trim().length < 20) {
      setSupportError('Add a subject and at least 20 characters describing how we can help.')
      return
    }
    setSupportBusy(true)
    try {
      const requestType = activeHelp === 'report' ? 'problem_report' : 'contact_support'
      const { data, error } = await supabase.from('support_requests').insert({
        user_id: session.user.id,
        request_type: requestType,
        category: supportCategory,
        subject: supportSubject.trim(),
        message: supportMessage.trim(),
        page_or_feature: activeHelp === 'report' ? reportArea : null,
        steps_to_reproduce: activeHelp === 'report' ? reportSteps.trim() || null : null,
        severity: activeHelp === 'report' ? reportSeverity : 'normal',
        contact_email: supportEmail.trim(),
        status: 'new',
      }).select('id, request_type, category, subject, status, created_at').single()
      if (error) {
        const migrationMissing = error.code === '42P01' || error.code === 'PGRST205'
        setSupportError(migrationMissing
          ? 'The support request database is not installed yet. Apply supabase/migrations/015_help_centre_support_requests.sql, then try again.'
          : 'Tikora could not save your request. Please try again later.')
        return
      }
      const saved = data as SupportRequest
      setSubmittedRequest(saved)
      setRecentRequests((current) => [saved, ...current.filter((item) => item.id !== saved.id)].slice(0, 5))
      setSupportSubject('')
      setSupportMessage('')
      setReportSteps('')
    } catch {
      setSupportError('A connection issue stopped Tikora from saving your request. Check your connection and try again.')
    } finally {
      setSupportBusy(false)
    }
  }

  async function sendPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setResetError('')
    setResetSuccess('')
    if (!supabase || !isSupabaseConfigured) {
      setResetError('Password assistance requires Supabase Auth to be configured for this deployment.')
      return
    }
    if (!resetEmail.trim()) {
      setResetError('Enter the email address connected to your Tikora account.')
      return
    }
    setResetBusy(true)
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
        redirectTo: window.location.origin,
      })
      if (error) {
        setResetError('Tikora could not send the reset email. Check the address and Auth email settings, then try again.')
        return
      }
      setResetSuccess('If an account exists for that email, a password-reset link has been sent. Open it on this device to choose a new password.')
    } catch {
      setResetError('A connection issue stopped the reset request. Check your connection and try again.')
    } finally {
      setResetBusy(false)
    }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return faqItems.filter((item) => {
      const categoryMatches = category === 'All questions' || item.category === category
      const searchMatches = !term || `${item.question} ${item.answer} ${item.category}`.toLowerCase().includes(term)
      return categoryMatches && searchMatches
    })
  }, [category, search])

  return (
    <div className="page-stack faq-page">
      <div className="faq-hero">
        <span className="faq-eyebrow">TIKORA HELP CENTRE</span>
        <h1>Frequently asked questions</h1>
        <p>Find answers about your account, friends, posts, LIVE rooms, gifting and creator features.</p>
        <label className="faq-search">
          <span aria-hidden="true"><TikoraIcon3D name="search" size={19} /></span>
          <input value={search} onChange={(event) => { setSearch(event.target.value); setOpenId(null) }} placeholder="Search a question or topic" aria-label="Search frequently asked questions" />
          {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search">×</button>}
        </label>
        <span className="faq-count">{filtered.length} {filtered.length === 1 ? 'answer' : 'answers'}</span>
      </div>

      <section className="faq-help-options" aria-label="Help and support options">
        <button type="button" className={activeHelp === 'contact' ? 'faq-help-card selected' : 'faq-help-card'} onClick={() => openHelp('contact')}>
          <span className="faq-help-icon"><TikoraIcon3D name="inbox" size={22} /></span><span><strong>Contact Support</strong><small>Ask a question or get help with Tikora.</small></span><i>→</i>
        </button>
        <button type="button" className={activeHelp === 'report' ? 'faq-help-card selected' : 'faq-help-card'} onClick={() => openHelp('report')}>
          <span className="faq-help-icon"><TikoraIcon3D name="flag" size={22} /></span><span><strong>Report a Problem</strong><small>Tell us what is broken or not working properly.</small></span><i>→</i>
        </button>
        <button type="button" className={activeHelp === 'account' ? 'faq-help-card selected' : 'faq-help-card'} onClick={() => openHelp('account')}>
          <span className="faq-help-icon"><TikoraIcon3D name="profile" size={22} /></span><span><strong>Account Assistance</strong><small>Sign-in, password and profile help.</small></span><i>→</i>
        </button>
      </section>

      {activeHelp && <section className="faq-help-panel">
        <div className="faq-help-panel-heading">
          <div><span className="faq-eyebrow">TIKORA SUPPORT</span><h2>{activeHelp === 'contact' ? 'Contact Support' : activeHelp === 'report' ? 'Report a Problem' : 'Account Assistance'}</h2><p>{activeHelp === 'contact' ? 'Send a private request about your Tikora account or a feature.' : activeHelp === 'report' ? 'Describe what happened so the team can investigate the issue.' : 'Get back into your account or manage your profile details.'}</p></div>
          <button type="button" className="faq-help-close" onClick={() => setActiveHelp(null)}>Close</button>
        </div>

        {(activeHelp === 'contact' || activeHelp === 'report') && <>
          {submittedRequest ? <div className="faq-submit-success">
            <strong>Your request has been recorded.</strong>
            <span>Reference: {submittedRequest.id}</span>
            <p>The request is stored privately against your Tikora account. In-app replies and support email notifications are not connected yet, so keep this reference for follow-up.</p>
            <button type="button" onClick={() => setSubmittedRequest(null)}>Send another request</button>
          </div> : <form className="faq-support-form" onSubmit={submitSupportRequest}>
            {!isSupabaseConfigured && <p className="faq-support-note">Support sending is not connected in this deployment. Your form will not be sent until Supabase is configured.</p>}
            {!session && <p className="faq-support-note">You can browse help without signing in. Sign in is required to send a private request.</p>}
            <div className="faq-form-grid">
              <label><span>Topic</span><select value={supportCategory} onChange={(event) => setSupportCategory(event.target.value)}>{supportCategories.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label><span>Contact email</span><input type="email" value={supportEmail} onChange={(event) => setSupportEmail(event.target.value)} required maxLength={254} placeholder="you@example.com" /></label>
            </div>
            {activeHelp === 'report' && <div className="faq-form-grid">
              <label><span>Where did it happen?</span><select value={reportArea} onChange={(event) => setReportArea(event.target.value)}>{reportAreas.map((item) => <option key={item}>{item}</option>)}</select></label>
              <label><span>Impact</span><select value={reportSeverity} onChange={(event) => setReportSeverity(event.target.value)}><option value="low">Low — minor inconvenience</option><option value="normal">Normal — feature affected</option><option value="high">High — cannot complete a task</option><option value="urgent">Urgent — safety or account access concern</option></select></label>
            </div>}
            <label><span>Subject</span><input value={supportSubject} onChange={(event) => setSupportSubject(event.target.value)} required minLength={4} maxLength={120} placeholder={activeHelp === 'report' ? 'Briefly describe the problem' : 'What do you need help with?'} /></label>
            <label><span>{activeHelp === 'report' ? 'What happened?' : 'How can we help?'}</span><textarea value={supportMessage} onChange={(event) => setSupportMessage(event.target.value)} required minLength={20} maxLength={5000} rows={5} placeholder={activeHelp === 'report' ? 'Describe what you saw, what you expected and any error message.' : 'Please include the details that will help us understand your question.'} /></label>
            {activeHelp === 'report' && <label><span>Steps to reproduce (optional)</span><textarea value={reportSteps} onChange={(event) => setReportSteps(event.target.value)} maxLength={3000} rows={3} placeholder={'1. Open the page…\n2. Select the control…\n3. Describe what happens…'} /></label>}
            <p className="faq-privacy-note">Do not include your password, verification codes, payment-card details or other sensitive information. Requests are private to your account. Attachments are not supported in this form yet.</p>
            {supportError && <p className="faq-form-error" role="alert">{supportError}</p>}
            <div className="faq-form-actions"><button className="faq-submit-button" type="submit" disabled={supportBusy || !isSupabaseConfigured || !session}>{supportBusy ? 'Submitting…' : activeHelp === 'report' ? 'Submit problem report' : 'Send support request'}</button>{!session && <button type="button" className="faq-secondary-button" onClick={onOpenSignIn}>Sign in to continue</button>}</div>
          </form>}
          {session && recentRequests.length > 0 && <div className="faq-request-history"><strong>Your recent requests</strong>{recentRequests.map((item) => <div key={item.id}><span><b>{item.subject}</b><small>{item.request_type === 'problem_report' ? 'Problem report' : 'Support request'} · {new Date(item.created_at).toLocaleDateString()}</small></span><em>{item.status.replaceAll('_', ' ')}</em></div>)}</div>}
          {requestsLoadError && <p className="faq-privacy-note">{requestsLoadError}</p>}
        </>}

        {activeHelp === 'account' && <div className="faq-account-tools">
          <div className="faq-account-status"><span>Signed-in account</span><strong>{session?.user.email ?? 'Not signed in'}</strong><small>{session ? 'Your Tikora session is active.' : 'Sign in to access account-specific settings.'}</small></div>
          <form className="faq-reset-form" onSubmit={sendPasswordReset}>
            <h3>Reset your password</h3><p>We will ask Supabase Auth to email a secure reset link. Tikora does not see or store your password.</p>
            <label><span>Account email</span><input type="email" value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} required maxLength={254} placeholder="you@example.com" /></label>
            {resetError && <p className="faq-form-error" role="alert">{resetError}</p>}
            {resetSuccess && <p className="faq-form-success" role="status">{resetSuccess}</p>}
            <button className="faq-submit-button" type="submit" disabled={resetBusy || !isSupabaseConfigured}>{resetBusy ? 'Sending…' : 'Email me a password reset link'}</button>
          </form>
          <div className="faq-account-actions"><div><strong>Update your profile</strong><p>Change your display name, username, bio and profile photo from your profile editor.</p></div><button type="button" onClick={onOpenProfile}>Open Profile</button></div>
          <div className="faq-account-actions"><div><strong>Need account access or privacy help?</strong><p>Contact Support and choose Account & sign-in. Never share a password or one-time verification code.</p></div><button type="button" onClick={() => openHelp('contact')}>Contact Support</button></div>
        </div>}
      </section>}

      <div className="faq-categories" aria-label="FAQ categories">
        {categories.map((item) => (
          <button type="button" key={item} className={category === item ? 'active' : ''} onClick={() => { setCategory(item); setOpenId(null) }}>
            {item}
          </button>
        ))}
      </div>

      <section className="faq-list" aria-label="Frequently asked questions">
        {filtered.map((item) => {
          const isOpen = openId === item.id
          return (
            <article className={isOpen ? 'faq-item open' : 'faq-item'} key={item.id}>
              <button type="button" className="faq-question" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : item.id)}>
                <span><small>{item.category}</small><strong>{item.question}</strong></span>
                <i aria-hidden="true">{isOpen ? '−' : '+'}</i>
              </button>
              {isOpen && <div className="faq-answer"><p>{item.answer}</p>
                {item.id === 'gift-gallery' && <button type="button" className="faq-inline-link" onClick={onOpenGiftGallery}>Open Gift Gallery <span>→</span></button>}
              </div>}
            </article>
          )
        })}
        {!filtered.length && <div className="faq-empty"><strong>No answers found</strong><span>Try a different search term or choose another category.</span></div>}
      </section>

      <p className="faq-footnote">Some features depend on the Tikora backend and external services being configured and deployed. This Help Centre describes the current project implementation and its documented limitations.</p>
    </div>
  )
}
