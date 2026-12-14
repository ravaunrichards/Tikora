import { useMemo, useState } from 'react'
import './faq.css'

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
    answer: 'Tikora Stories are designed to expire after 24 hours. The server-side expiry and removal of stored media require migration 008 and the scheduled cleanup-expired-stories Edge Function to be deployed and configured.',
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
    answer: 'The Gifter Level Up Program has 50 levels based on cumulative gift coins spent while enrolled. Tikora uses the exact cumulative thresholds in migration 011, sourced from your progression references. Level 50 requires 97,500,000 cumulative gift coins. Earned levels and badges are shown on your profile.',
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
]

export default function Faq({ onOpenGiftGallery }: { onOpenGiftGallery: () => void }) {
  const [category, setCategory] = useState('All questions')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<string | null>('account')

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
          <span aria-hidden="true">⌕</span>
          <input value={search} onChange={(event) => { setSearch(event.target.value); setOpenId(null) }} placeholder="Search a question or topic" aria-label="Search frequently asked questions" />
          {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search">×</button>}
        </label>
        <span className="faq-count">{filtered.length} {filtered.length === 1 ? 'answer' : 'answers'}</span>
      </div>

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
