import { useMemo, useState, type FormEvent } from 'react'
import {
  chats,
  coHostLayouts,
  creators,
  gifts,
  initialPosts,
  leaderboard,
  leagueFragments,
  type Creator,
  type FeedPost,
  type Gift,
} from './data'
import { useSavedState } from './lib/storage'
import { isSupabaseConfigured } from './lib/supabase'

type Screen = 'home' | 'discover' | 'live' | 'league' | 'inbox' | 'profile'
type LiveMode = 'Camera' | 'Audio only' | 'Mobile gaming'
type RoomLayout = (typeof coHostLayouts)[number]['name']
type Team = 'a' | 'b'
type CoHostArrangement = 'Duo' | 'Trio' | 'Squad' | 'Team 2v2'
type Participant = {
  id: string
  name: string
  initials: string
  color: string
  role: 'Host' | 'Co-host'
  team: Team
}
type LiveRoom = {
  name: string
  handle: string
  title: string
  mode: LiveMode
  isMine: boolean
  viewers: number
}

const navigation: { id: Screen; icon: string; label: string }[] = [
  { id: 'home', icon: '⌂', label: 'Home' },
  { id: 'discover', icon: '⌕', label: 'Discover' },
  { id: 'live', icon: '◉', label: 'LIVE' },
  { id: 'league', icon: '✧', label: 'League' },
  { id: 'inbox', icon: '▤', label: 'Inbox' },
  { id: 'profile', icon: '◎', label: 'Profile' },
]

const coHostArrangements: { id: CoHostArrangement; label: string; description: string }[] = [
  { id: 'Duo', label: '2 hosts', description: 'Host A vs Host B' },
  { id: 'Trio', label: '3 hosts', description: 'Host A, B and C' },
  { id: 'Squad', label: '4 hosts', description: 'Host A, B, C and D' },
  { id: 'Team 2v2', label: '2 vs 2', description: 'Hosts A & B vs C & D' },
]

const liveComments = [
  { name: 'niaonair', text: 'The energy is unreal ✨' },
  { name: 'marcusmakes', text: 'Let’s gooo!' },
  { name: 'keishabloom', text: 'Sending love from the island 💗' },
]

function Avatar({
  initials,
  color,
  size = 'normal',
  live = false,
}: {
  initials: string
  color: string
  size?: 'small' | 'normal' | 'large' | 'xl'
  live?: boolean
}) {
  return (
    <span className={['avatar', 'avatar-' + size, live ? 'avatar-live' : ''].join(' ')} style={{ background: color }}>
      {initials}
    </span>
  )
}

function Brand() {
  return (
    <div className="brand-lockup">
      <span className="brand-mark"><i /><i /><i /></span>
      <span className="brand-word">tikora<span>.</span></span>
    </div>
  )
}

function PageHeading({ eyebrow, title, subtitle, action }: {
  eyebrow?: string
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  )
}

function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [posts, setPosts] = useSavedState<FeedPost[]>('tikora.posts', initialPosts)
  const [likedPosts, setLikedPosts] = useSavedState<string[]>('tikora.likes', [])
  const [followedCreators, setFollowedCreators] = useSavedState<string[]>('tikora.follows', ['nia', 'marc'])
  const [coinBalance, setCoinBalance] = useSavedState<number>('tikora.coins', 1250)
  const [gifterXp, setGifterXp] = useSavedState<number>('tikora.gifterXp', 740)
  const [studioOpen, setStudioOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [walletOpen, setWalletOpen] = useState(false)
  const [giftOpen, setGiftOpen] = useState(false)
  const [coHostOpen, setCoHostOpen] = useState(false)
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState('')
  const [feedTab, setFeedTab] = useState<'For you' | 'Following'>('For you')
  const [liveTitle, setLiveTitle] = useState('Good vibes and good people ✨')
  const [liveMode, setLiveMode] = useState<LiveMode>('Camera')
  const [layout, setLayout] = useState<RoomLayout>('Side by Side')
  const [layoutOpen, setLayoutOpen] = useState(false)
  const [activeRoom, setActiveRoom] = useState<LiveRoom | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [arrangement, setArrangement] = useState<CoHostArrangement>('Duo')
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [battle, setBattle] = useState(false)
  const [battleScore, setBattleScore] = useState({ a: 529, b: 218 })
  const [battleTeam, setBattleTeam] = useState<Team>('a')
  const [battleWinner, setBattleWinner] = useState<string | null>(null)
  const [postCaption, setPostCaption] = useState('')
  const [commentDraft, setCommentDraft] = useState('')
  const [sentComments, setSentComments] = useState<string[]>([])
  const [activeChat, setActiveChat] = useState('c1')
  const [chatDraft, setChatDraft] = useState('')

  const gifterLevel = Math.min(50, 1 + Math.floor(gifterXp / 500))
  const nextLevelProgress = Math.round(((gifterXp % 500) / 500) * 100)

  const matchingCreators = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return creators
    return creators.filter((creator) =>
      [creator.name, creator.handle, creator.category].some((item) => item.toLowerCase().includes(term)),
    )
  }, [search])

  const displayPosts = useMemo(() => {
    if (feedTab === 'For you') return posts
    return posts.filter((post) => followedCreators.includes(post.creatorId))
  }, [feedTab, followedCreators, posts])

  function notify(message: string) {
    setToast(message)
    window.setTimeout(() => setToast(''), 2600)
  }

  function getCreator(id: string): Creator {
    return creators.find((creator) => creator.id === id) ?? creators[0]
  }

  function toggleLike(postId: string) {
    setLikedPosts((current) =>
      current.includes(postId) ? current.filter((id) => id !== postId) : [...current, postId],
    )
  }

  function toggleFollow(creatorId: string) {
    const following = followedCreators.includes(creatorId)
    setFollowedCreators((current) =>
      following ? current.filter((id) => id !== creatorId) : [...current, creatorId],
    )
    notify(following ? 'Creator removed from Following' : 'You are now following this creator')
  }

  function openRoom(creator: Creator, isMine = false) {
    setParticipants([
      { id: 'host-' + creator.id, name: creator.name, initials: creator.initials, color: creator.color, role: 'Host', team: 'a' },
      { id: 'slot-2', name: 'Open co-host spot', initials: '+', color: 'linear-gradient(135deg,#262d49,#414b70)', role: 'Co-host', team: 'b' },
    ])
    setLayout('Side by Side')
    setArrangement('Duo')
    setMuted(false)
    setCameraOff(false)
    setBattle(false)
    setBattleWinner(null)
    setBattleScore({ a: 529, b: 218 })
    setActiveRoom({
      name: creator.name,
      handle: creator.handle,
      title: isMine ? liveTitle : creator.live ? 'Pull up and join the conversation 💬' : 'A little time to connect',
      mode: isMine ? liveMode : 'Camera',
      isMine,
      viewers: isMine ? 0 : 264,
    })
  }

  function startLive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const me: Creator = {
      id: 'you',
      name: 'Your channel',
      handle: '@you',
      initials: 'YO',
      color: 'linear-gradient(135deg,#fe5b85,#8d5cf6)',
      followers: '1.2K',
      category: 'Creator',
    }
    openRoom(me, true)
    setStudioOpen(false)
    notify(liveMode === 'Audio only' ? 'Your audio-only LIVE is ready' : 'Your LIVE room is ready')
  }

  function inviteCreator(creator: Creator) {
    const currentHosts = participants.filter((participant) => participant.initials !== '+')
    if (currentHosts.some((participant) => participant.id === creator.id || participant.id === 'host-' + creator.id)) {
      notify('That creator is already a host in this room')
      return
    }
    if (arrangement === 'Team 2v2' && currentHosts.length >= 4) {
      notify('A 2 vs 2 arrangement supports four live hosts')
      return
    }
    if (currentHosts.filter((participant) => participant.role === 'Co-host').length >= 7) {
      notify('This room has reached its co-host limit')
      return
    }
    const nextTeam: Team = currentHosts.length % 2 === 0 ? 'a' : 'b'
    setParticipants((current) => [
      ...current.filter((participant) => participant.initials !== '+'),
      { id: creator.id, name: creator.name, initials: creator.initials, color: creator.color, role: 'Co-host', team: nextTeam },
    ])
    setCoHostOpen(false)
    notify(creator.name + ' was added as a co-host')
  }

  function chooseArrangement(nextArrangement: CoHostArrangement) {
    if (nextArrangement === 'Team 2v2') {
      const currentHostCount = participants.filter((participant) => participant.initials !== '+').length
      if (currentHostCount > 4) {
        notify('A 2 vs 2 arrangement needs four or fewer hosts. Remove extra co-hosts first.')
        return
      }
    }

    setArrangement(nextArrangement)
    if (nextArrangement === 'Team 2v2') {
      setParticipants((current) =>
        current
          .filter((participant) => participant.initials !== '+')
          .map((participant, index) => ({ ...participant, team: index % 2 === 0 ? 'a' : 'b' })),
      )
    }
  }

  function sendGift(gift: Gift) {
    if (!activeRoom) return
    if (coinBalance < gift.coins) {
      setGiftOpen(false)
      setWalletOpen(true)
      notify('Not enough coins. Add demo coins to continue.')
      return
    }
    setCoinBalance((current) => current - gift.coins)
    setGifterXp((current) => current + gift.coins)
    if (battle) {
      const next = battleScore[battleTeam] + gift.coins
      setBattleScore((current) => ({ ...current, [battleTeam]: current[battleTeam] + gift.coins }))
      if (next >= 1000) setBattleWinner(battleTeam === 'a' ? 'Team A' : 'Team B')
    }
    setGiftOpen(false)
    notify(gift.emoji + ' ' + gift.name + ' sent · ' + gift.coins.toLocaleString() + ' coins (demo)')
  }

  function createPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!postCaption.trim()) return
    const newPost: FeedPost = {
      id: 'post-' + Date.now(),
      creatorId: 'nia',
      caption: postCaption.trim(),
      topic: 'Your post',
      art: 'art-orbit',
      likes: 0,
      comments: 0,
      time: 'just now',
    }
    setPosts((current) => [newPost, ...current])
    setPostCaption('')
    setCreateOpen(false)
    setScreen('home')
    notify('Your post was added to this demo feed')
  }

  function sendComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!commentDraft.trim()) return
    setSentComments((current) => [...current, commentDraft.trim()])
    setCommentDraft('')
  }

  function addDemoCoins() {
    setCoinBalance((current) => current + 1000)
    setWalletOpen(false)
    notify('1,000 demo coins added to your wallet')
  }

  function openStudio() {
    setStudioOpen(true)
    setLiveTitle('Good vibes and good people ✨')
    setLiveMode('Camera')
  }

  function renderPost(post: FeedPost) {
    const creator = getCreator(post.creatorId)
    const liked = likedPosts.includes(post.id)
    return (
      <article className="post-card" key={post.id}>
        <div className="post-topline">
          <div className="creator-inline">
            <Avatar initials={creator.initials} color={creator.color} />
            <div>
              <strong>{creator.name} {creator.verified && <span className="verified">✓</span>}</strong>
              <span>{creator.handle} · {post.time}</span>
            </div>
          </div>
          <button className="icon-button ghost-button" aria-label="More post options" onClick={() => notify('More post options')}>•••</button>
        </div>
        <div className={'post-art ' + post.art}>
          <div className="art-kicker">{post.topic}</div>
          <div className="art-orb art-orb-one" />
          <div className="art-orb art-orb-two" />
          <div className="art-caption">{post.topic === 'Music' ? 'Find your rhythm.' : post.topic === 'Lifestyle' ? 'Make room for joy.' : 'Create your next chapter.'}</div>
          <div className="art-footer"><span>tikora moments</span><span>✦</span></div>
        </div>
        <div className="post-copy">{post.caption}</div>
        <div className="post-actions">
          <button className={liked ? 'post-action active' : 'post-action'} onClick={() => toggleLike(post.id)}>
            <span>{liked ? '♥' : '♡'}</span> {(post.likes + (liked ? 1 : 0)).toLocaleString()}
          </button>
          <button className="post-action" onClick={() => setCommentsOpen(true)}><span>▢</span> {post.comments}</button>
          <button className="post-action" onClick={() => {
            void navigator.clipboard?.writeText(window.location.origin + '/post/' + post.id)
            notify('Post link copied when clipboard access is available')
          }}><span>↗</span> Share</button>
          <span className="post-topic">#{post.topic.replace(/\s+/g, '')}</span>
        </div>
      </article>
    )
  }

  function renderHome() {
    return (
      <div className="home-layout">
        <div className="feed-column">
          <section className="hero-banner">
            <div className="hero-glow hero-glow-one" />
            <div className="hero-glow hero-glow-two" />
            <div className="hero-content">
              <div className="hero-label"><span className="pulse-dot" /> YOUR COMMUNITY, IN MOTION</div>
              <h2>Your people.<br /><span>Your moment.</span></h2>
              <p>Share what moves you. Find your crowd. Go live together.</p>
              <div className="hero-actions">
                <button className="button button-primary" onClick={openStudio}><span>◉</span> Go LIVE</button>
                <button className="button button-soft" onClick={() => setScreen('discover')}>Explore creators <span>→</span></button>
              </div>
            </div>
            <div className="hero-art" aria-hidden="true">
              <div className="hero-ring ring-one" />
              <div className="hero-ring ring-two" />
              <div className="hero-core">t<span>.</span></div>
              <div className="floating-chip chip-top">✦  LIVE NOW</div>
              <div className="floating-chip chip-bottom"><span className="pulse-dot" /> 2.4K creators online</div>
            </div>
          </section>

          <section className="live-rail-section">
            <div className="section-heading-row">
              <div><div className="eyebrow">HAPPENING NOW</div><h2>Live rooms</h2></div>
              <button className="text-button" onClick={() => setScreen('live')}>See all <span>→</span></button>
            </div>
            <div className="live-rail">
              {creators.filter((creator) => creator.live).slice(0, 4).map((creator, index) => (
                <button className="live-mini-card" key={creator.id} onClick={() => openRoom(creator)}>
                  <div className={'live-mini-art live-mini-' + index}>
                    <Avatar initials={creator.initials} color={creator.color} size="large" live />
                    <span className="live-tag"><i /> LIVE</span>
                    <span className="viewer-count">◉ {['1.2K', '264', '89', '502'][index]}</span>
                  </div>
                  <strong>{creator.name}</strong>
                  <span>{creator.category} · {creator.handle}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="feed-section">
            <div className="section-heading-row feed-heading">
              <div><div className="eyebrow">THE COMMUNITY FEED</div><h2>For you</h2></div>
              <div className="segmented">
                {(['For you', 'Following'] as const).map((tab) => (
                  <button key={tab} className={feedTab === tab ? 'selected' : ''} onClick={() => setFeedTab(tab)}>{tab}</button>
                ))}
              </div>
            </div>
            {displayPosts.length ? displayPosts.map(renderPost) : (
              <div className="empty-state"><span>✦</span><h3>Your circle is quiet</h3><p>Follow a few creators and their latest moments will show up here.</p><button className="button button-primary" onClick={() => setScreen('discover')}>Find creators</button></div>
            )}
          </section>
        </div>

        <aside className="right-column">
          <div className="side-card wallet-card">
            <div className="side-card-top"><span className="side-icon coin-icon">◈</span><span className="eyebrow">YOUR WALLET</span></div>
            <div className="wallet-amount">{coinBalance.toLocaleString()} <span>coins</span></div>
            <p>Use coins to celebrate creators while they are live.</p>
            <button className="button button-outline full-button" onClick={() => setWalletOpen(true)}>View wallet <span>→</span></button>
          </div>

          <div className="side-card creator-card">
            <div className="section-heading-row compact"><div><div className="eyebrow">PEOPLE TO KNOW</div><h3>Creators to follow</h3></div></div>
            {creators.slice(0, 4).map((creator) => (
              <div className="suggested-creator" key={creator.id}>
                <Avatar initials={creator.initials} color={creator.color} />
                <div className="suggested-info"><strong>{creator.name}</strong><span>{creator.followers} followers</span></div>
                <button className={followedCreators.includes(creator.id) ? 'follow-small following' : 'follow-small'} onClick={() => toggleFollow(creator.id)}>
                  {followedCreators.includes(creator.id) ? '✓' : '+'}
                </button>
              </div>
            ))}
            <button className="text-button full-link" onClick={() => setScreen('discover')}>Discover more creators <span>→</span></button>
          </div>

          <div className="side-card progress-card">
            <div className="progress-icon">♛</div>
            <div className="eyebrow">GIFTER PROGRESS</div>
            <h3>Level {gifterLevel} supporter</h3>
            <p>You are building your place in the community.</p>
            <div className="progress-track"><span style={{ width: nextLevelProgress + '%' }} /></div>
            <div className="progress-meta"><span>{gifterXp.toLocaleString()} XP</span><span>{nextLevelProgress}% to next</span></div>
            <button className="text-button" onClick={() => setScreen('profile')}>View your badges <span>→</span></button>
          </div>
        </aside>
      </div>
    )
  }

  function renderDiscover() {
    return (
      <div className="page-stack">
        <PageHeading eyebrow="FIND YOUR CROWD" title="Discover" subtitle="Find creators, conversations and live rooms worth staying for." />
        <div className="search-box"><span>⌕</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search creators or categories" /><kbd>⌘ K</kbd></div>
        <div className="category-pills">
          {['For you', 'Music', 'Gaming', 'Lifestyle', 'Comedy', 'Talk', 'Creator'].map((category) => (
            <button key={category} className={search.toLowerCase() === category.toLowerCase() ? 'category-pill active' : 'category-pill'} onClick={() => setSearch(category === 'For you' ? '' : category)}>{category}</button>
          ))}
        </div>
        <div className="section-heading-row"><div><div className="eyebrow">CREATORS TO EXPLORE</div><h2>Meet your next favourite</h2></div><span className="muted-count">{matchingCreators.length} creators</span></div>
        <div className="creator-grid">
          {matchingCreators.map((creator, index) => (
            <article className="creator-discovery-card" key={creator.id}>
              <div className={'creator-cover cover-' + index}>
                <span className="cover-spark">✦</span>
                {creator.live && <span className="live-tag"><i /> LIVE</span>}
                <Avatar initials={creator.initials} color={creator.color} size="xl" live={creator.live} />
              </div>
              <div className="creator-discovery-copy">
                <div><strong>{creator.name} {creator.verified && <span className="verified">✓</span>}</strong><span>{creator.handle}</span></div>
                <p>{creator.category} · {creator.followers} followers</p>
                <div className="creator-card-actions">
                  <button className={followedCreators.includes(creator.id) ? 'button button-follow active' : 'button button-follow'} onClick={() => toggleFollow(creator.id)}>
                    {followedCreators.includes(creator.id) ? 'Following' : 'Follow'}
                  </button>
                  {creator.live && <button className="button button-watch" onClick={() => openRoom(creator)}>Watch LIVE</button>}
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="discover-banner">
          <div><div className="eyebrow">MAKE IT A MOMENT</div><h2>Your camera. Your story.</h2><p>Start a room and invite your people on screen with you.</p></div>
          <button className="button button-primary" onClick={openStudio}>Start a LIVE <span>→</span></button>
        </div>
      </div>
    )
  }

  function renderLiveDirectory() {
    return (
      <div className="page-stack">
        <PageHeading eyebrow="LIVE ON TIKORA" title="Live rooms" subtitle="Drop into a conversation, meet new people, or start your own room." action={<button className="button button-primary" onClick={openStudio}>◉ Go LIVE</button>} />
        <div className="live-feature-card">
          <div className="live-feature-visual">
            <div className="feature-glow" />
            <div className="feature-avatars">
              <Avatar initials="NJ" color={creators[0].color} size="xl" live />
              <Avatar initials="MR" color={creators[1].color} size="xl" live />
            </div>
            <div className="live-battle-ribbon"><span>TEAM A</span><strong>VS</strong><span>TEAM B</span></div>
            <div className="battle-score-preview"><strong>5,294</strong><span>LIVE BATTLE</span><strong>4,816</strong></div>
          </div>
          <div className="live-feature-copy"><div className="eyebrow">FEATURED LIVE BATTLE</div><h2>Bring the energy.</h2><p>Two teams. One room. Your community decides the moment.</p><button className="button button-primary" onClick={() => openRoom(creators[0])}>Enter featured room <span>→</span></button></div>
        </div>
        <div className="section-heading-row"><div><div className="eyebrow">RIGHT NOW</div><h2>Explore live creators</h2></div><span className="live-total"><i /> 2,400+ online</span></div>
        <div className="live-grid">
          {creators.filter((creator) => creator.live).map((creator, index) => (
            <button className="live-directory-card" key={creator.id} onClick={() => openRoom(creator)}>
              <div className={'live-directory-art live-art-' + index}>
                <Avatar initials={creator.initials} color={creator.color} size="xl" live />
                <span className="live-tag"><i /> LIVE</span>
                <span className="viewer-count">◉ {['1.2K', '264', '89', '502'][index]}</span>
                <span className="live-art-title">{['Late night melodies', 'Let’s talk ideas', 'Come hang out', 'Game night'][index]}</span>
              </div>
              <div className="live-directory-copy"><strong>{creator.name}</strong><span>{creator.category} · {creator.handle}</span></div>
            </button>
          ))}
        </div>
      </div>
    )
  }

  function renderLeague() {
    return (
      <div className="page-stack">
        <PageHeading eyebrow="COMMUNITY COMPETITION" title="Tikora League" subtitle="Celebrate consistent creators and the communities that show up for them." />
        <div className="league-hero">
          <div><div className="eyebrow">CURRENT LEAGUE CYCLE</div><h2>Climb together.</h2><p>Earn points through meaningful LIVE moments, gifts and community participation.</p><div className="league-season"><span className="season-dot" /> Season 01 · Community rising</div></div>
          <div className="league-trophy">🏆<span>TOP 1%</span></div>
        </div>
        <div className="league-content-grid">
          <section className="panel-card">
            <div className="section-heading-row compact"><div><div className="eyebrow">LEADERBOARD</div><h2>Top creators</h2></div><span className="period-chip">This week</span></div>
            <div className="leaderboard-list">
              {leaderboard.map((person, index) => (
                <div className="leaderboard-row" key={person.handle}>
                  <span className={'rank-number rank-' + index}>{index + 1}</span>
                  <Avatar initials={person.initials} color={person.color} />
                  <div className="leader-profile"><strong>{person.name}</strong><span>{person.handle}</span></div>
                  <div className="leader-points"><strong>{person.points}</strong><span>points</span></div>
                </div>
              ))}
            </div>
          </section>
          <section className="panel-card fragment-panel">
            <div className="eyebrow">LEAGUE A</div><h2>Fragment rules</h2><p>Reference scoring bands used to explain rank movement.</p>
            <div className="fragment-list">
              {leagueFragments.map((item) => (
                <div className="fragment-row" key={item.fragments}>
                  <span className="fragment-value">◇ {item.fragments}</span>
                  <div><strong>{item.range}</strong><span>{item.label}</span></div>
                </div>
              ))}
            </div>
          </section>
        </div>
        <div className="league-note"><span>✦</span><p>League points and rank fragments are demo values in this build. Final scoring rules should be confirmed before production launch.</p></div>
      </div>
    )
  }

  function renderInbox() {
    const selected = chats.find((chat) => chat.id === activeChat) ?? chats[0]
    return (
      <div className="page-stack">
        <PageHeading eyebrow="STAY CONNECTED" title="Inbox" subtitle="Your conversations, invitations and creator connections." />
        <div className="inbox-layout">
          <section className="panel-card chat-list">
            <div className="chat-search"><span>⌕</span><input placeholder="Search messages" /></div>
            {chats.map((chat) => (
              <button className={activeChat === chat.id ? 'chat-preview active' : 'chat-preview'} key={chat.id} onClick={() => setActiveChat(chat.id)}>
                <Avatar initials={chat.initials} color={chat.color} size="large" />
                <span className="chat-preview-copy"><strong>{chat.name}</strong><span>{chat.message}</span></span>
                <span className="chat-preview-time">{chat.time}{chat.unread > 0 && <i>{chat.unread}</i>}</span>
              </button>
            ))}
          </section>
          <section className="panel-card conversation-panel">
            <div className="conversation-header"><Avatar initials={selected.initials} color={selected.color} /><div><strong>{selected.name}</strong><span>Connected on Tikora</span></div><span className="online-indicator">● Online</span></div>
            <div className="conversation-body">
              <div className="conversation-date">TODAY</div>
              <div className="message-bubble received">{selected.message}<span>{selected.time} ago</span></div>
              <div className="message-bubble sent">Hey! Great to connect here. 💜<span>Just now</span></div>
              {chatDraft.trim() && <div className="message-bubble sent">{chatDraft}<span>Draft</span></div>}
            </div>
            <form className="message-compose" onSubmit={(event) => { event.preventDefault(); if (chatDraft.trim()) { notify('Message sent in this local preview'); setChatDraft('') } }}>
              <input value={chatDraft} onChange={(event) => setChatDraft(event.target.value)} placeholder="Write a message..." />
              <button type="submit" aria-label="Send message">➤</button>
            </form>
          </section>
        </div>
      </div>
    )
  }

  function renderProfile() {
    return (
      <div className="page-stack">
        <PageHeading eyebrow="YOUR SPACE" title="Profile" subtitle="Your identity, your community and the moments you share." action={<button className="button button-outline" onClick={() => notify('Profile editor will connect to your account settings')}>Edit profile</button>} />
        <section className="profile-hero">
          <div className="profile-cover"><div className="cover-line cover-line-one" /><div className="cover-line cover-line-two" /></div>
          <div className="profile-main">
            <Avatar initials="RR" color="linear-gradient(135deg,#fe5b85,#8d5cf6)" size="xl" />
            <div className="profile-name"><h2>Ravaun Richards <span className="verified">✓</span></h2><p>@ravaun · Creator on Tikora</p><span>Building ideas, communities and things worth sharing. ✨</span></div>
            <div className="profile-stats"><div><strong>1.2K</strong><span>Followers</span></div><div><strong>328</strong><span>Following</span></div><div><strong>18</strong><span>Moments</span></div></div>
          </div>
        </section>
        <div className="profile-grid">
          <section className="panel-card profile-level-card">
            <div className="eyebrow">SUPPORTER PROGRESSION</div>
            <div className="level-emblem"><span className="level-emblem-art" style={{ backgroundPosition: (((gifterLevel - 1) % 5) * 25) + '% ' + (Math.floor((gifterLevel - 1) / 5) * (100 / 9)) + '%' }} aria-hidden="true" /><span>LV {gifterLevel}</span></div>
            <h2>Gifter level {gifterLevel}</h2><p>Your support helps creators feel the love.</p>
            <div className="progress-track"><span style={{ width: nextLevelProgress + '%' }} /></div>
            <div className="progress-meta"><span>{gifterXp.toLocaleString()} XP earned</span><span>{nextLevelProgress}%</span></div>
          </section>
          <section className="panel-card badge-panel">
            <div className="section-heading-row compact"><div><div className="eyebrow">BADGE COLLECTION</div><h2>Level badges</h2></div><span className="period-chip">1–50</span></div>
            <div className="badge-grid">
              {Array.from({ length: 50 }, (_, index) => index + 1).map((level) => (
                <div className={level <= gifterLevel ? 'level-badge unlocked' : 'level-badge'} key={level}>
                  <span className="level-badge-art" style={{ backgroundPosition: (((level - 1) % 5) * 25) + '% ' + (Math.floor((level - 1) / 5) * (100 / 9)) + '%' }} aria-hidden="true" />
                  <small>LV {level}</small>
                </div>
              ))}
            </div>
            <p className="badge-footnote">All 50 badge levels use the supplied reference artwork. Locked levels remain muted until your progress reaches them.</p>
          </section>
        </div>
        <div className="profile-posts"><div className="section-heading-row"><div><div className="eyebrow">YOUR MOMENTS</div><h2>Recent posts</h2></div></div>{posts.slice(0, 2).map(renderPost)}</div>
      </div>
    )
  }

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-label">MENU</div>
        <nav className="sidebar-nav">
          {navigation.map((item) => (
            <button key={item.id} className={screen === item.id ? 'nav-item active' : 'nav-item'} onClick={() => setScreen(item.id)}>
              <span className="nav-icon">{item.icon}</span><span>{item.label}</span>
              {item.id === 'inbox' && <i className="nav-unread" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-live-card">
          <div className="sidebar-live-orb">◉</div>
          <strong>Your moment starts here.</strong>
          <span>Bring your community together.</span>
          <button className="button button-primary full-button" onClick={openStudio}>Go LIVE <span>→</span></button>
        </div>
        <div className="sidebar-account">
          <Avatar initials="RR" color="linear-gradient(135deg,#fe5b85,#8d5cf6)" />
          <div><strong>Ravaun Richards</strong><span>@ravaun</span></div>
          <button className="icon-button ghost-button" aria-label="Account options" onClick={() => setScreen('profile')}>•••</button>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="mobile-brand"><Brand /></div>
          <div className="topbar-search" onClick={() => setScreen('discover')}><span>⌕</span><span>Search Tikora</span><kbd>⌘ K</kbd></div>
          <div className="topbar-actions">
            <button className="icon-button topbar-icon" onClick={() => setScreen('inbox')} aria-label="Open inbox">▤<i /></button>
            <button className="wallet-pill" onClick={() => setWalletOpen(true)}><span>◈</span>{coinBalance.toLocaleString()}<small>coins</small></button>
            <button className="button button-primary topbar-live" onClick={openStudio}>◉ Go LIVE</button>
          </div>
        </header>
        <main className="main-content">
          {screen === 'home' && renderHome()}
          {screen === 'discover' && renderDiscover()}
          {screen === 'live' && renderLiveDirectory()}
          {screen === 'league' && renderLeague()}
          {screen === 'inbox' && renderInbox()}
          {screen === 'profile' && renderProfile()}
        </main>
      </div>

      <nav className="mobile-nav">
        {navigation.map((item) => (
          <button key={item.id} className={screen === item.id ? 'mobile-nav-item active' : 'mobile-nav-item'} onClick={() => setScreen(item.id)}>
            <span>{item.icon}</span><small>{item.label}</small>
          </button>
        ))}
        <button className="mobile-nav-item mobile-create" onClick={() => setCreateOpen(true)}><span>＋</span><small>Create</small></button>
      </nav>

      {studioOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setStudioOpen(false) }}>
          <form className="modal-card studio-modal" onSubmit={startLive}>
            <div className="modal-heading"><div><div className="eyebrow">LIVE STUDIO</div><h2>Set the room.</h2><p>Choose how you want to show up for your community.</p></div><button type="button" className="modal-close" onClick={() => setStudioOpen(false)}>×</button></div>
            <label className="field-label" htmlFor="live-title">LIVE title</label>
            <input id="live-title" className="text-field" value={liveTitle} onChange={(event) => setLiveTitle(event.target.value)} maxLength={80} placeholder="Give your LIVE a title" />
            <div className="field-label">Choose your format</div>
            <div className="mode-options">
              {([
                { name: 'Camera', icon: '◉', detail: 'Video and audio' },
                { name: 'Audio only', icon: '♫', detail: 'Voice-first room' },
                { name: 'Mobile gaming', icon: '▣', detail: 'Share your gameplay' },
              ] as const).map((mode) => (
                <button type="button" key={mode.name} className={liveMode === mode.name ? 'mode-option selected' : 'mode-option'} onClick={() => setLiveMode(mode.name)}>
                  <span className="mode-icon">{mode.icon}</span><strong>{mode.name}</strong><small>{mode.detail}</small><i>{liveMode === mode.name ? '●' : '○'}</i>
                </button>
              ))}
            </div>
            <div className="studio-info"><span>♧</span><p>You can invite co-hosts, change room layouts, and start a LIVE battle after your room opens.</p></div>
            <button className="button button-primary full-button studio-submit" type="submit">Start LIVE <span>→</span></button>
            <p className="demo-caption">Preview mode · Camera and realtime publishing require a connected LiveKit service.</p>
          </form>
        </div>
      )}

      {createOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false) }}>
          <form className="modal-card" onSubmit={createPost}>
            <div className="modal-heading"><div><div className="eyebrow">CREATE A MOMENT</div><h2>Share something real.</h2><p>Post a thought for your community.</p></div><button type="button" className="modal-close" onClick={() => setCreateOpen(false)}>×</button></div>
            <textarea className="text-area" value={postCaption} onChange={(event) => setPostCaption(event.target.value)} placeholder="What's happening in your world?" rows={5} maxLength={280} />
            <div className="compose-footer"><span>{postCaption.length}/280</span><button type="submit" className="button button-primary" disabled={!postCaption.trim()}>Publish moment <span>→</span></button></div>
          </form>
        </div>
      )}

      {walletOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setWalletOpen(false) }}>
          <div className="modal-card wallet-modal">
            <div className="modal-heading"><div><div className="eyebrow">TIKORA WALLET</div><h2>Your coins.</h2><p>Celebrate the creators who make your day.</p></div><button className="modal-close" onClick={() => setWalletOpen(false)}>×</button></div>
            <div className="wallet-balance-panel"><span>◈</span><div><small>AVAILABLE BALANCE</small><strong>{coinBalance.toLocaleString()} <em>coins</em></strong></div></div>
            <div className="wallet-demo-note">Top-ups are disabled in this preview. Add demo coins to test gifts and the gifter progression.</div>
            <button className="button button-primary full-button" onClick={addDemoCoins}>＋ Add 1,000 demo coins</button>
            <p className="demo-caption">No real payment is taken and demo coins have no cash value.</p>
          </div>
        </div>
      )}

      {activeRoom && (
        <div className="live-room-overlay">
          <div className="room-topbar">
            <div className="room-host"><Avatar initials={activeRoom.isMine ? 'YO' : getCreator(creators.find((creator) => creator.name === activeRoom.name)?.id ?? 'nia').initials} color={activeRoom.isMine ? 'linear-gradient(135deg,#fe5b85,#8d5cf6)' : (creators.find((creator) => creator.name === activeRoom.name)?.color ?? creators[0].color)} /><div><strong>{activeRoom.name}</strong><span>{activeRoom.handle}</span></div></div>
            <div className="room-status"><i /> {activeRoom.isMine ? 'YOUR LIVE' : 'LIVE'} <span>◉ {activeRoom.viewers.toLocaleString()}</span></div>
            <button className="room-close" onClick={() => { setActiveRoom(null); if (activeRoom.isMine) notify('LIVE ended · session summary is available in your creator dashboard') }}>×</button>
          </div>
          <div className="room-titlebar"><span className="live-tag"><i /> LIVE</span><strong>{activeRoom.title}</strong><span className="room-mode-tag">{activeRoom.mode === 'Audio only' ? '♫ AUDIO ONLY' : activeRoom.mode === 'Mobile gaming' ? '▣ GAMING' : '◉ VIDEO'}</span></div>
          {battle && (
            <div className="battle-panel">
              <div className="battle-scoreline"><strong>{battleScore.a.toLocaleString()}</strong><span>LIVE BATTLE</span><strong>{battleScore.b.toLocaleString()}</strong></div>
              <div className="battle-progress"><span style={{ width: (battleScore.a / Math.max(battleScore.a + battleScore.b, 1) * 100) + '%' }} /></div>
              <div className="battle-teams"><button className={battleTeam === 'a' ? 'active' : ''} onClick={() => setBattleTeam('a')}>TEAM A · BOOST</button><button className={battleTeam === 'b' ? 'active' : ''} onClick={() => setBattleTeam('b')}>TEAM B · BOOST</button></div>
              {battleWinner && <div className="victory-lap">🏆 {battleWinner} takes the lead · Victory lap!</div>}
            </div>
          )}
          <div className="room-workspace">
            <div className="room-stage-area">
              <div className="cohost-arrangement-bar">
                <div className="cohost-arrangement-copy"><strong>Host composition</strong><span>Every tile is a separate live host.</span></div>
                <div className="cohost-arrangement-options">
                  {coHostArrangements.map((option) => (
                    <button key={option.id} title={option.description} className={arrangement === option.id ? 'arrangement-option selected' : 'arrangement-option'} onClick={() => chooseArrangement(option.id)}>
                      <strong>{option.label}</strong><small>{option.description}</small>
                    </button>
                  ))}
                </div>
              </div>
              <div className={'room-stage stage-' + (layout === 'Side by Side' ? 'side' : layout === 'Spotlight' ? 'spotlight' : layout === 'Full Screen' ? 'full' : layout === 'Roundtable 1' || layout === 'Roundtable 2' ? 'roundtable' : layout === 'Fixed Panel' || layout === 'Fluid Panel' ? 'panel' : 'grid') + ' ' + (arrangement === 'Team 2v2' ? 'stage-format-teams' : 'stage-format-' + arrangement.toLowerCase())}>
                {(() => {
                  const activeParticipants = participants.filter((participant) => participant.initials !== '+')
                  const arrangementSlots = arrangement === 'Duo' ? 2 : arrangement === 'Trio' ? 3 : 4
                  const layoutSlots = layout === 'Fixed Grid' || layout === 'Fluid Grid' ? 9 : layout === 'Roundtable 2' ? 6 : layout === 'Fixed Panel' || layout === 'Fluid Panel' || layout === 'Spotlight' ? 5 : arrangementSlots
                  const requestedSlots = arrangement === 'Team 2v2' ? 4 : layoutSlots
                  const visibleSlots = Math.max(activeParticipants.length, requestedSlots)

                  const renderPlaceholder = (key: string) => (
                    <button className="cohost-placeholder" key={key} onClick={() => setCoHostOpen(true)}>
                      <span>＋</span><small>Invite co-host</small>
                    </button>
                  )
                  const renderTile = (participant: Participant, index: number) => (
                    <div className={'stage-tile ' + (index === 0 ? 'stage-host' : '')} key={participant.id} style={{ background: activeRoom.mode === 'Audio only' ? 'linear-gradient(145deg,#111b39,#242044)' : participant.color }}>
                      {activeRoom.mode === 'Audio only' ? <div className="audio-pulse"><span>♫</span><i /><i /><i /></div> : <div className="tile-orbit"><span>{participant.initials}</span></div>}
                      <div className="tile-name"><span>{participant.role === 'Host' ? 'HOST' : participant.team === 'a' ? 'TEAM A' : 'TEAM B'}</span><strong>{participant.name}</strong></div>
                      <span className="tile-mic">{muted && index === 0 ? '◌' : cameraOff && index === 0 ? '▣' : '♫'}</span>
                    </div>
                  )

                  if (arrangement === 'Team 2v2') {
                    return (['a', 'b'] as Team[]).map((team) => {
                      const teamParticipants = activeParticipants.filter((participant) => participant.team === team).slice(0, 2)
                      return (
                        <section className={'team-stage-column team-stage-' + team} key={team}>
                          <div className="team-stage-label">TEAM {team.toUpperCase()} <span>{teamParticipants.length}/2 hosts</span></div>
                          <div className="team-stage-hosts">
                            {teamParticipants.map((participant, index) => renderTile(participant, index))}
                            {Array.from({ length: Math.max(0, 2 - teamParticipants.length) }, (_, index) => renderPlaceholder('team-' + team + '-' + index))}
                          </div>
                        </section>
                      )
                    })
                  }

                  return Array.from({ length: visibleSlots }, (_, index) => {
                    const participant = activeParticipants[index]
                    return participant ? renderTile(participant, index) : renderPlaceholder('empty-' + index)
                  })
                })()}
              </div>
              <div className="stage-caption"><span className="pulse-dot" /> {participants.filter((participant) => participant.initials !== '+').length} hosts on screen <span>·</span> {layout}</div>
              <div className="room-control-bar">
                <button className={muted ? 'room-control muted' : 'room-control'} onClick={() => setMuted((value) => !value)}><span>{muted ? '◌' : '♫'}</span><small>{muted ? 'Unmute' : 'Mute'}</small></button>
                <button className={cameraOff ? 'room-control muted' : 'room-control'} onClick={() => setCameraOff((value) => !value)}><span>{cameraOff ? '◉' : '▣'}</span><small>{cameraOff ? 'Camera off' : 'Camera'}</small></button>
                <button className="room-control" onClick={() => setLayoutOpen((value) => !value)}><span>▦</span><small>Layout</small></button>
                <button className="room-control" onClick={() => setCoHostOpen(true)}><span>＋</span><small>Co-host</small></button>
                <button className="room-control" onClick={() => setGiftOpen(true)}><span>🎁</span><small>Gifts</small></button>
                <button className={battle ? 'room-control active' : 'room-control'} onClick={() => { setBattle((value) => !value); setBattleWinner(null) }}><span>⚔</span><small>{battle ? 'End battle' : 'Battle'}</small></button>
                <button className="room-control room-control-end" onClick={() => { setActiveRoom(null); if (activeRoom.isMine) notify('LIVE ended · demo session closed') }}><span>×</span><small>{activeRoom.isMine ? 'End LIVE' : 'Leave'}</small></button>
              </div>
            </div>
            <aside className="room-chat">
              <div className="room-chat-heading"><strong>Live chat</strong><span>Community guidelines</span></div>
              <div className="room-chat-messages">
                {liveComments.map((comment, index) => <div className="room-chat-message" key={comment.name}><strong>{comment.name}</strong><span>{comment.text}</span></div>)}
                {sentComments.map((comment, index) => <div className="room-chat-message own" key={index}><strong>you</strong><span>{comment}</span></div>)}
                {battle && <div className="room-chat-message system"><strong>Tikora</strong><span>Battle is on! Send support to your team.</span></div>}
              </div>
              <form className="room-chat-compose" onSubmit={sendComment}><input value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Say something kind..." /><button type="submit">➤</button></form>
              <div className="room-chat-bottom"><button onClick={() => setGiftOpen(true)}>🎁 Send a gift</button><span>Be kind. Keep it safe.</span></div>
            </aside>
          </div>
          {layoutOpen && <div className="layout-popover"><div className="layout-popover-heading"><strong>Co-host layout</strong><button onClick={() => setLayoutOpen(false)}>×</button></div><div className="layout-option-grid">{coHostLayouts.map((option) => <button className={layout === option.name ? 'layout-option selected' : 'layout-option'} key={option.name} onClick={() => { setLayout(option.name); setLayoutOpen(false) }}><span>{option.icon}</span><strong>{option.name}</strong><small>{option.detail}</small></button>)}</div></div>}
          {giftOpen && <div className="gift-tray-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setGiftOpen(false) }}><div className="gift-tray"><div className="gift-tray-heading"><div><div className="eyebrow">SHOW SOME LOVE</div><h3>Send a gift</h3></div><button className="modal-close" onClick={() => setGiftOpen(false)}>×</button></div><div className="gift-tabs"><span className="active">All gifts</span><span>Favorites</span><span>Special</span><button onClick={() => { setGiftOpen(false); setWalletOpen(true) }}>◈ {coinBalance.toLocaleString()}</button></div><div className="gift-grid">{gifts.map((gift) => <button key={gift.id} className="gift-card" onClick={() => sendGift(gift)}><span className="gift-emoji">{gift.emoji}</span><strong>{gift.name}</strong><small>◈ {gift.coins.toLocaleString()}</small></button>)}</div><p className="demo-caption">Demo gifts update local coins and gifter XP only. No real transfer occurs.</p></div></div>}
          {coHostOpen && <div className="modal-backdrop nested-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCoHostOpen(false) }}><div className="modal-card cohost-modal"><div className="modal-heading"><div><div className="eyebrow">BUILD THE ROOM</div><h2>Invite a co-host.</h2><p>Add another creator to share the same LIVE stage.</p></div><button className="modal-close" onClick={() => setCoHostOpen(false)}>×</button></div><div className="cohost-creator-list">{creators.filter((creator) => !participants.some((participant) => participant.id === creator.id)).map((creator) => <div className="cohost-creator" key={creator.id}><Avatar initials={creator.initials} color={creator.color} /><div><strong>{creator.name}</strong><span>{creator.handle}</span></div><button className="button button-follow" onClick={() => inviteCreator(creator)}>＋ Invite</button></div>)}</div><p className="demo-caption">Co-host invitations are simulated in this local preview. Realtime acceptance requires accounts and LiveKit.</p></div></div>}
        </div>
      )}

      {commentsOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommentsOpen(false) }}><div className="modal-card"><div className="modal-heading"><div><div className="eyebrow">COMMUNITY CONVERSATION</div><h2>Comments</h2><p>Keep the conversation thoughtful.</p></div><button className="modal-close" onClick={() => setCommentsOpen(false)}>×</button></div><div className="comment-sample"><strong>@niaonair</strong><span>This is exactly the energy I needed today 💗</span></div><div className="comment-sample"><strong>@marcusmakes</strong><span>Keep going. We see you!</span></div><form className="message-compose" onSubmit={(event) => { event.preventDefault(); if (commentDraft.trim()) { notify('Comment added to the local preview'); setCommentDraft(''); setCommentsOpen(false) } }}><input value={commentDraft} onChange={(event) => setCommentDraft(event.target.value)} placeholder="Add a comment..." /><button type="submit">➤</button></form></div></div>}

      {toast && <div className="toast-message"><span>✦</span>{toast}</div>}
      <div className="build-status" title={isSupabaseConfigured ? 'Supabase is configured' : 'Local demo mode'}><i className={isSupabaseConfigured ? 'connected' : ''} />{isSupabaseConfigured ? 'Backend configured' : 'Local preview'}</div>
    </div>
  )
}

export default App
