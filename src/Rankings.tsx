import { useCallback, useEffect, useMemo, useState } from 'react'
import { leagueTiers } from './data'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import './rankings.css'
import { TikoraIcon3D } from './TikoraIcon3D'
import { ProfileAvatar } from './ProfileAvatar'

type RankingTab = 'Daily' | 'League' | 'Popular' | 'History'
type LeagueTierId = (typeof leagueTiers)[number]['id']

type DailyRankingRow = {
  creator_id: string
  display_name: string
  username: string
  avatar_url: string | null
  gift_coins: number
  gift_count: number
  ranking_position: number
  ranking_date: string
  next_update_at: string
}

type LeagueRankingRow = {
  creator_id: string
  league_division: string
  display_name: string
  username: string
  avatar_url: string | null
  league_points: number
  cycle_start: string
  ranking_position: number
}

type PopularLiveRow = {
  room_id: string
  host_id: string
  room_title: string
  room_mode: string
  started_at: string | null
  host_name: string
  host_username: string
  host_avatar_url: string | null
  viewer_count: number
  gift_coins: number
}

type RankingHistoryRow = {
  ranking_date: string
  creator_id: string
  display_name: string
  username: string
  avatar_url: string | null
  gift_coins: number
  gift_count: number
  ranking_position: number
}

type RankingsProps = {
  onOpenLiveDirectory: () => void
  onOpenGiftGallery: () => void
  onOpenLiveRoom: (roomId: string) => void
}

const LEAGUE_DIVISIONS = ['D5', 'D4', 'D3', 'D2', 'D1', 'C5', 'C4', 'C3', 'C2', 'C1', 'B5', 'B4', 'B3', 'B2', 'B1', 'A3', 'A2', 'A1'] as const

const LEAGUE_PROMOTION_PATHS = [
  { label: 'League A', stages: ['A3', 'A2', 'A1'] },
  { label: 'League B', stages: ['B5', 'B4', 'B3', 'B2', 'B1'] },
  { label: 'League C', stages: ['C5', 'C4', 'C3', 'C2', 'C1'] },
  { label: 'League D', stages: ['D5', 'D4', 'D3', 'D2', 'D1'] },
]

const numberFormat = new Intl.NumberFormat('en-US')

function RankingRibbon({ position }: { position: number }) {
  const finish = position === 1 ? '#e9c879' : position === 2 ? '#d9e4ef' : position === 3 ? '#c78b63' : '#7da9d5'
  const shadow = position === 1 ? '#8b5d20' : position === 2 ? '#60758d' : position === 3 ? '#70452e' : '#294c78'
  return <span className="tikora-ranking-ribbon" role="img" aria-label={'TIKORA rank number ' + position}>
    <svg viewBox="0 0 72 82" aria-hidden="true" focusable="false">
      <path d="M10 5h52v19L51 39 36 31 21 39 10 24z" fill={finish} stroke={shadow} strokeWidth="2"/>
      <path d="M14 27 24 35 19 74 34 64 36 31 21 39z" fill={shadow}/>
      <path d="M58 27 48 35 53 74 38 64 36 31 51 39z" fill={finish} stroke={shadow} strokeWidth="1.5"/>
      <path d="M36 8 59 17 59 44 36 61 13 44 13 17z" fill={shadow} stroke={finish} strokeWidth="3"/>
      <path d="M36 13 53 20 53 41 36 54 19 41 19 20z" fill={finish} stroke="#fff" strokeOpacity=".55" strokeWidth="1"/>
      <path d="M23 21 36 15 49 21" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="2"/>
      <text x="36" y="39" textAnchor="middle" fontFamily="Arial,sans-serif" fontSize={position > 9 ? 17 : 22} fontWeight="900" fill={shadow}>{position}</text>
    </svg>
  </span>
}

function number(value: number | null | undefined) {
  return numberFormat.format(Number(value ?? 0))
}

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || 'TK'
}

function jamaicaDateLabel(date: string) {
  const value = new Date(date + 'T12:00:00-05:00')
  return new Intl.DateTimeFormat('en-JM', {
    timeZone: 'America/Jamaica',
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(value)
}

function nextJamaicaMidnight(now: number) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Jamaica',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now)
  const read = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0)
  // Jamaica uses UTC-5 year-round; this is the next 00:00 in America/Jamaica.
  return Date.UTC(read('year'), read('month') - 1, read('day') + 1, 5, 0, 0)
}

function countdownLabel(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  return [hours, minutes, remainder].map((part) => String(part).padStart(2, '0')).join(':')
}

function CreatorAvatar({ name, url, userId }: { name: string; url: string | null; userId?: string | null }) {
  return <ProfileAvatar name={name} userId={userId} url={url} className="ranking-avatar" fallbackClassName="ranking-avatar ranking-avatar-fallback" />
}

function RankingRow({
  position,
  name,
  username,
  avatarUrl,
  userId,
  score,
  scoreLabel,
  extra,
}: {
  position: number
  name: string
  username: string
  avatarUrl: string | null
  userId?: string | null
  score: number
  scoreLabel: string
  extra?: string
}) {
  const positionStyle = position <= 3 ? 'ranking-position-' + position : 'ranking-position-other'
  return (
    <div className={'ranking-row' + (position <= 3 ? ' ranking-row-top' : '')}>
      <span className={'ranking-position ' + positionStyle}><RankingRibbon position={position} /></span>
      <CreatorAvatar name={name} url={avatarUrl} userId={userId} />
      <span className="ranking-creator-copy">
        <strong>{name}</strong>
        <small>@{username.replace(/^@/, '')}</small>
        {extra && <small className="ranking-row-extra">{extra}</small>}
      </span>
      <span className="ranking-score">
        <strong>{number(score)}</strong>
        <small>{scoreLabel}</small>
      </span>
    </div>
  )
}

export default function Rankings({ onOpenLiveDirectory, onOpenGiftGallery, onOpenLiveRoom }: RankingsProps) {
  const [tab, setTab] = useState<RankingTab>('Daily')
  const [leagueTier, setLeagueTier] = useState<LeagueTierId>('A')
  const [leagueDivision, setLeagueDivision] = useState<string>('D5')
  const [historyDays, setHistoryDays] = useState(7)
  const [dailyRows, setDailyRows] = useState<DailyRankingRow[]>([])
  const [leagueRows, setLeagueRows] = useState<LeagueRankingRow[]>([])
  const [popularLiveRows, setPopularLiveRows] = useState<PopularLiveRow[]>([])
  const [historyRows, setHistoryRows] = useState<RankingHistoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [now, setNow] = useState(Date.now())

  const currentTier = leagueTiers.find((tier) => tier.id === leagueTier) ?? leagueTiers[0]
  const nextUpdate = nextJamaicaMidnight(now)
  const remaining = nextUpdate - now

  const loadRankings = useCallback(async () => {
    const client = supabase
    if (!client) {
      setLoading(false)
      setRefreshing(false)
      return
    }

    setRefreshing(true)
    const [dailyResult, leagueResult, liveResult, historyResult] = await Promise.all([
      client.rpc('get_tikora_daily_creator_rankings', { p_limit: 100 }),
      client.rpc('get_tikora_weekly_league_rankings_by_division', { p_division: leagueDivision, p_limit: 100 }),
      client.rpc('get_tikora_popular_live', { p_limit: 20 }),
      client.rpc('get_tikora_daily_creator_ranking_history', { p_days: historyDays, p_limit: 10 }),
    ])

    const errorMessages = [
      dailyResult.error?.message,
      leagueResult.error?.message,
      liveResult.error?.message,
      historyResult.error?.message,
    ].filter((message): message is string => Boolean(message))
    if (errorMessages.length) {
      setErrorMessage('League and ranking data is not available yet. Apply the latest Tikora Supabase migrations, including 20261222100000_activate_league_divisions_d5_default.sql. ' + errorMessages[0])
    } else {
      setErrorMessage('')
    }

    setDailyRows(Array.isArray(dailyResult.data) ? dailyResult.data as DailyRankingRow[] : [])
    setLeagueRows(Array.isArray(leagueResult.data) ? leagueResult.data as LeagueRankingRow[] : [])
    setPopularLiveRows(Array.isArray(liveResult.data) ? liveResult.data as PopularLiveRow[] : [])
    setHistoryRows(Array.isArray(historyResult.data) ? historyResult.data as RankingHistoryRow[] : [])
    setLoading(false)
    setRefreshing(false)
  }, [historyDays, leagueDivision])

  useEffect(() => {
    void loadRankings()
    const refreshId = window.setInterval(() => void loadRankings(), 60_000)
    return () => window.clearInterval(refreshId)
  }, [loadRankings])

  useEffect(() => {
    const clockId = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(clockId)
  }, [])

  const historyGroups = useMemo(() => {
    const groups = new Map<string, RankingHistoryRow[]>()
    for (const row of historyRows) {
      const current = groups.get(row.ranking_date) ?? []
      current.push(row)
      groups.set(row.ranking_date, current)
    }
    return Array.from(groups.entries()).sort(([left], [right]) => right.localeCompare(left))
  }, [historyRows])

  return (
    <div className="page-stack rankings-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">CREATOR RANKINGS & DISCOVERY</div>
          <h1>Rankings</h1>
          <p>Daily creator standings, League progress, popular LIVE rooms and past results.</p>
        </div>
        <button className="button button-soft" type="button" onClick={() => void loadRankings()} disabled={refreshing}>
          {refreshing ? 'Refreshing…' : '↻ Refresh'}
        </button>
      </div>

      <section className="ranking-next-update" aria-live="off">
        <div className="ranking-update-icon"><TikoraIcon3D name="calendar" size={25} /></div>
        <div className="ranking-update-copy">
          <span className="eyebrow">NEXT DAILY RANKING UPDATE</span>
          <strong>{remaining <= 0 ? 'Updating now' : countdownLabel(remaining)}</strong>
          <small>Daily standings reset at 12:00 AM Jamaica time (America/Jamaica).</small>
        </div>
        <span className="ranking-update-time">MIDNIGHT · UTC−5</span>
      </section>

      {!isSupabaseConfigured && (
        <div className="ranking-data-notice">
          <strong>Live ranking data needs a backend connection.</strong>
          <span>Connect Tikora to its Supabase project and apply migration 020. No sample scores are shown as real rankings.</span>
        </div>
      )}
      {isSupabaseConfigured && errorMessage && (
        <div className="ranking-data-notice ranking-data-notice-warning" role="status">
          <strong>Ranking setup is incomplete.</strong>
          <span>{errorMessage}</span>
        </div>
      )}

      <nav className="ranking-tabs" aria-label="Ranking sections">
        {(['Daily', 'League', 'Popular', 'History'] as const).map((item) => (
          <button key={item} type="button" className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </nav>

      {tab === 'Daily' && (
        <section className="panel-card ranking-panel">
          <div className="section-heading-row compact">
            <div><div className="eyebrow">TODAY · JAMAICA TIME</div><h2>Daily ranking</h2></div>
            <span className="period-chip">{dailyRows.length} ranked creators</span>
          </div>
          <p className="ranking-explainer">Creators are ranked by gift-coin value received during the current Jamaica calendar day. Gift sending continues to use Tikora’s existing secure LIVE gift flow.</p>
          {loading ? <p className="ranking-empty">Loading daily standings…</p> : dailyRows.length ? (
            <>
              <div className="ranking-podium" aria-label="Daily top three creators">
                {dailyRows.slice(0, 3).map((row) => (
                  <article className={'ranking-podium-card ranking-podium-' + row.ranking_position} key={row.creator_id}>
                    <span className="ranking-podium-place"><RankingRibbon position={Number(row.ranking_position)} /> <span>No. {row.ranking_position}</span></span>
                    <CreatorAvatar name={row.display_name} url={row.avatar_url} userId={row.creator_id} />
                    <strong>{row.display_name}</strong>
                    <small>@{row.username.replace(/^@/, '')}</small>
                    <span className="ranking-podium-score">{number(row.gift_coins)} coins</span>
                  </article>
                ))}
              </div>
              {dailyRows.length > 3 && (
                <div className="ranking-list">
                  {dailyRows.slice(3).map((row) => <RankingRow key={row.creator_id} position={Number(row.ranking_position)} name={row.display_name} username={row.username} avatarUrl={row.avatar_url} userId={row.creator_id} score={Number(row.gift_coins)} scoreLabel="gift coins" extra={number(row.gift_count) + ' gifts received'} />)}
                </div>
              )}
            </>
          ) : <p className="ranking-empty">No gifts have been recorded for today’s ranking yet.</p>}
          <div className="ranking-badge-reference">
            <div><strong>TIKORA ranking ribbons</strong><span>Original TIKORA rank emblems with readable position numbers.</span></div>
            <div className="ranking-badge-strip">
              {Array.from({ length: 8 }, (_, index) => index + 1).map((position) => <RankingRibbon key={position} position={position} />)}
            </div>
          </div>
        </section>
      )}

      {tab === 'League' && (
        <div className="ranking-league-layout">
          <section className="panel-card ranking-panel">
            <div className="section-heading-row compact">
              <div><div className="eyebrow">CURRENT WEEK</div><h2>League leaderboard</h2></div>
              <label className="ranking-history-filter"><span>Division</span><select value={leagueDivision} onChange={(event) => setLeagueDivision(event.target.value)}>{LEAGUE_DIVISIONS.map((division) => <option key={division} value={division}>{division}</option>)}</select></label>
            </div>
            <p className="ranking-explainer">Every account starts in D5. Weekly League points continue to use Tikora’s existing gift ledger and are ranked within the selected division. LIVE viewer points and Guardian standings remain separate.</p>
            {loading ? <p className="ranking-empty">Loading League standings…</p> : leagueRows.length ? (
              <div className="ranking-list">
                {leagueRows.map((row) => <RankingRow key={row.creator_id} position={Number(row.ranking_position)} name={row.display_name} username={row.username} avatarUrl={row.avatar_url} userId={row.creator_id} score={Number(row.league_points)} scoreLabel="League points" />)}
              </div>
            ) : <p className="ranking-empty">No weekly League points have been recorded for this cycle yet.</p>}
          </section>
          <section className="panel-card ranking-panel ranking-fragments-panel">
            <div className="eyebrow">REFERENCE DIVISIONS</div>
            <h2>League fragment guide</h2>
            <div className="league-tier-tabs">
              {leagueTiers.map((tier) => <button key={tier.id} type="button" className={leagueTier === tier.id ? 'league-tier-tab active' : 'league-tier-tab'} onClick={() => setLeagueTier(tier.id)}>{tier.id === 'D2-D5' ? 'D2–D5' : 'League ' + tier.id}</button>)}
            </div>
            <span className="period-chip">{currentTier.name}</span>
            <div className="league-fragment-grid">
              {currentTier.fragments.map((fragment) => <div className="league-fragment-card" key={fragment.value}><span>◇ {fragment.value}</span><strong>{fragment.range}</strong></div>)}
            </div>
            <div className="league-reference-image">
              <img src={currentTier.reference} alt={currentTier.name + ' fragment rules from the supplied reference'} loading="lazy" />
              <span>Original {currentTier.name} reference</span>
            </div>
            <div className="league-promotion-paths">
              <div className="eyebrow">DIVISION PROMOTION PATH</div>
              {LEAGUE_PROMOTION_PATHS.map((path) => (
                <div className="league-promotion-row" key={path.label}>
                  <strong>{path.label}</strong>
                  <div className="league-promotion-stages">
                    {path.stages.map((stage, index) => (
                      <span className="league-promotion-step" key={stage}>
                        {index > 0 && <span className="league-promotion-arrow" aria-hidden="true">›</span>}
                        <b>{stage}</b>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <p className="ranking-reference-note">League membership is active: existing accounts are initialized to D5 and new accounts receive D5 automatically. The selected division shows its own weekly leaderboard; existing gift scoring and the supplied fragment references remain intact.</p>
          </section>
        </div>
      )}

      {tab === 'Popular' && (
        <section className="panel-card ranking-panel">
          <div className="section-heading-row compact">
            <div><div className="eyebrow">LIVE RIGHT NOW</div><h2>Popular</h2></div>
            <span className="period-chip">{popularLiveRows.length} public rooms</span>
          </div>
          <p className="ranking-explainer">Public rooms are ordered by recent viewer heartbeats, with gift activity as a tie-break. Private and follower-only rooms are not listed here.</p>
          {loading ? <p className="ranking-empty">Finding popular LIVE rooms…</p> : popularLiveRows.length ? (
            <div className="ranking-live-list">
              {popularLiveRows.map((room) => (
                <div className="ranking-live-row" key={room.room_id}>
                  <CreatorAvatar name={room.host_name} url={room.host_avatar_url} userId={room.host_id} />
                  <div className="ranking-live-copy">
                    <strong>{room.room_title}</strong>
                    <span>{room.host_name} · @{room.host_username.replace(/^@/, '')}</span>
                    <small>{room.room_mode.replaceAll('_', ' ')} · {number(room.gift_coins)} gift coins received</small>
                  </div>
                  <div className="ranking-live-viewers"><strong>{number(room.viewer_count)}</strong><small>viewers</small></div>
                  <button className="button button-watch" type="button" onClick={() => onOpenLiveRoom(room.room_id)}>Open LIVE</button>
                </div>
              ))}
            </div>
          ) : <p className="ranking-empty">There are no public LIVE rooms at the moment.</p>}
          <div className="ranking-actions">
            <button className="button button-primary" type="button" onClick={onOpenLiveDirectory}>Explore LIVE rooms</button>
            <button className="button button-soft" type="button" onClick={onOpenGiftGallery}>Browse gifts</button>
          </div>
        </section>
      )}

      {tab === 'History' && (
        <section className="panel-card ranking-panel">
          <div className="section-heading-row compact">
            <div><div className="eyebrow">PREVIOUS DAILY CYCLES</div><h2>Ranking history</h2></div>
            <label className="ranking-history-filter">
              <span>Period</span>
              <select value={historyDays} onChange={(event) => setHistoryDays(Number(event.target.value))}>
                <option value={7}>Last 7 days</option>
                <option value={14}>Last 14 days</option>
                <option value={30}>Last 30 days</option>
              </select>
            </label>
          </div>
          <p className="ranking-explainer">Past standings are reconstructed from completed gift events by Jamaica calendar day. Each day shows its top ten creators.</p>
          {loading ? <p className="ranking-empty">Loading ranking history…</p> : historyGroups.length ? (
            <div className="ranking-history-groups">
              {historyGroups.map(([date, rows]) => (
                <details className="ranking-history-day" key={date} open={historyGroups[0][0] === date}>
                  <summary><strong>{jamaicaDateLabel(date)}</strong><span>{rows.length} ranked creators</span></summary>
                  <div className="ranking-list">
                    {rows.map((row) => <RankingRow key={row.creator_id} position={Number(row.ranking_position)} name={row.display_name} username={row.username} avatarUrl={row.avatar_url} userId={row.creator_id} score={Number(row.gift_coins)} scoreLabel="gift coins" extra={number(row.gift_count) + ' gifts received'} />)}
                  </div>
                </details>
              ))}
            </div>
          ) : <p className="ranking-empty">No completed daily ranking history is available for this period yet.</p>}
        </section>
      )}

      <section className="ranking-send-gifts">
        <div><span className="eyebrow">SUPPORT YOUR FAVOURITE CREATORS</span><strong>Send gifts in a LIVE</strong><small>Choose a public LIVE room first, then send gifts through Tikora’s existing wallet and gift ledger.</small></div>
        <div className="ranking-actions">
          <button type="button" className="button button-primary" onClick={onOpenLiveDirectory}>Find a LIVE</button>
          <button type="button" className="button button-soft" onClick={onOpenGiftGallery}>Send gifts</button>
        </div>
      </section>
    </div>
  )
}
