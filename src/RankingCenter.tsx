import { useEffect, useMemo, useState } from 'react'
import { leagueTiers } from './data'
import { supabase } from './lib/supabase'
import './rankings.css'

type RankingRow = {
  creator_id: string
  display_name: string
  username: string
  avatar_url: string | null
  total_points: number
  gift_count?: number
  ranking_position: number
}

type HistoryRow = RankingRow & { ranking_date: string }
type LeagueTierId = 'A' | 'B' | 'C' | 'D'
type RankingTab = 'Daily ranking' | 'League' | 'Ranking History'

const dailyBadgeFiles = [
  'Screenshot_20261112_021224_TikTok(1).png',
  'Screenshot_20261112_021224_TikTok(2).png',
  'Screenshot_20261112_021309_TikTok(1).png',
  'Screenshot_20261112_021309_TikTok(2).png',
  'Screenshot_20261112_021333_TikTok(1).png',
  'Screenshot_20261112_021343_TikTok(1).png',
  'Screenshot_20261112_021355_TikTok(1).png',
  'Screenshot_20261112_021407_TikTok(1).png',
]

const dailyBadgeUrl = (file: string) =>
  'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Daily%20Ranking%20Badge/png/' +
  encodeURIComponent(file)

const tierProgression: Record<LeagueTierId, string[]> = {
  A: ['A3', 'A2', 'A1'],
  B: ['B5', 'B4', 'B3', 'B2', 'B1'],
  C: ['C5', 'C4', 'C3', 'C2', 'C1'],
  D: ['D5', 'D4', 'D3', 'D2', 'D1'],
}

const tierProgressionReference =
  'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/League/Screenshot_20261112_020458_TikTok%281%29.jpg'
const leagueBadgeReference =
  'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/League/Screenshot_20261112_020436_TikTok%281%29.jpg'
const lowerLeagueReference =
  'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/League/Screenshot_20261112_020350_TikTok%281%29.jpg'

function utcDate(value: Date) {
  return value.toISOString().slice(0, 10)
}

function formatPoints(value: number) {
  return Math.max(0, Number(value) || 0).toLocaleString()
}

function formatRemaining(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000))
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  return [
    days ? days + 'd' : '',
    String(hours).padStart(2, '0') + 'h',
    String(minutes).padStart(2, '0') + 'm',
    String(remainder).padStart(2, '0') + 's',
  ].filter(Boolean).join(' ')
}

function CreatorAvatar({ row }: { row: RankingRow }) {
  const initials = row.display_name.split(/\s+/).map((part) => part[0] ?? '').join('').slice(0, 2).toUpperCase() || 'CR'
  return row.avatar_url
    ? <img className="ranking-avatar" src={row.avatar_url} alt="" loading="lazy" />
    : <span className="ranking-avatar ranking-avatar-fallback" aria-hidden="true">{initials}</span>
}

function RankPosition({ position }: { position: number }) {
  const file = dailyBadgeFiles[position - 1]
  return (
    <span className={'ranking-position ranking-position-' + position}>
      {file && position <= 8
        ? <img src={dailyBadgeUrl(file)} alt={'Daily ranking badge for place ' + position} loading="lazy" />
        : <strong>#{position}</strong>}
    </span>
  )
}

function RankingRows({ rows, emptyText }: { rows: RankingRow[]; emptyText: string }) {
  if (!rows.length) return <div className="ranking-empty">{emptyText}</div>
  return (
    <div className="ranking-table">
      {rows.map((row) => (
        <div className={row.ranking_position <= 3 ? 'ranking-row podium-row' : 'ranking-row'} key={row.creator_id}>
          <RankPosition position={Number(row.ranking_position)} />
          <CreatorAvatar row={row} />
          <span className="ranking-creator-copy"><strong>{row.display_name}</strong><small>@{row.username}</small></span>
          <span className="ranking-score"><strong>{formatPoints(row.total_points)}</strong><small>gift coins</small></span>
        </div>
      ))}
    </div>
  )
}

export default function RankingCenter({
  onOpenGifts,
  onOpenLive,
}: {
  onOpenGifts: () => void
  onOpenLive: () => void
}) {
  const [activeTab, setActiveTab] = useState<RankingTab>('Daily ranking')
  const [selectedTier, setSelectedTier] = useState<LeagueTierId>('A')
  const [rankingDate, setRankingDate] = useState(() => utcDate(new Date()))
  const [dailyRows, setDailyRows] = useState<RankingRow[]>([])
  const [leagueRows, setLeagueRows] = useState<RankingRow[]>([])
  const [historyRows, setHistoryRows] = useState<HistoryRow[]>([])
  const [nextUpdateAt, setNextUpdateAt] = useState<string | null>(null)
  const [now, setNow] = useState(Date.now())
  const [loading, setLoading] = useState(false)
  const [serviceError, setServiceError] = useState('')

  const currentTier = leagueTiers.find((tier) => tier.id === selectedTier) ?? leagueTiers[0]
  const historyByDate = useMemo(() => {
    const grouped = new Map<string, HistoryRow[]>()
    for (const row of historyRows) {
      const rows = grouped.get(row.ranking_date) ?? []
      rows.push(row)
      grouped.set(row.ranking_date, rows)
    }
    return [...grouped.entries()].sort(([a], [b]) => b.localeCompare(a))
  }, [historyRows])

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client) {
      setDailyRows([])
      setLeagueRows([])
      setHistoryRows([])
      setServiceError('Connect Tikora to Supabase and apply migration 019 to enable shared rankings and history.')
      setLoading(false)
      return
    }

    let cancelled = false
    const loadRankings = async () => {
      setLoading(true)
      const [daily, league, history, nextUpdate] = await Promise.all([
        client.rpc('get_tikora_daily_creator_ranking', { p_ranking_date: rankingDate, p_limit: 100 }),
        client.rpc('get_tikora_league_rankings', { p_limit: 100 }),
        client.rpc('get_tikora_ranking_history', { p_days: 7, p_limit: 3 }),
        client.rpc('get_tikora_ranking_next_update'),
      ])
      if (cancelled) return

      setDailyRows((daily.data ?? []) as RankingRow[])
      setLeagueRows((league.data ?? []) as RankingRow[])
      setHistoryRows((history.data ?? []) as HistoryRow[])
      if (nextUpdate.data) setNextUpdateAt(String(nextUpdate.data))

      const firstError = daily.error ?? league.error ?? history.error ?? nextUpdate.error
      setServiceError(firstError
        ? 'Ranking services are not ready. Apply migration 019 to Tikora’s Supabase project, then reload this page. (' + firstError.message + ')'
        : '')
      setLoading(false)
    }

    void loadRankings()
    const refresh = window.setInterval(() => { void loadRankings() }, 30_000)
    return () => {
      cancelled = true
      window.clearInterval(refresh)
    }
  }, [rankingDate])

  const nextUpdateTime = nextUpdateAt ? Date.parse(nextUpdateAt) : Number.NaN
  const remaining = Number.isFinite(nextUpdateTime) ? Math.max(0, nextUpdateTime - now) : null
  const nextUpdateLabel = Number.isFinite(nextUpdateTime)
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(nextUpdateTime)
    : 'Available after migration 019 is applied'

  return (
    <div className="page-stack ranking-center">
      <div className="ranking-page-heading">
        <div>
          <div className="eyebrow">TIKORA CREATOR RANKINGS</div>
          <h1>Daily ranking &amp; League</h1>
          <p>Daily creator standings, League progression and verified ranking history.</p>
        </div>
        <div className="ranking-heading-actions">
          <button className="button button-soft" onClick={onOpenLive}>Popular LIVE</button>
          <button className="button button-primary" onClick={onOpenGifts}>Send gifts</button>
        </div>
      </div>

      <section className="ranking-next-update panel-card">
        <div className="ranking-update-copy">
          <span className="eyebrow">NEXT UPDATE</span>
          <h2>Daily ranking reset</h2>
          <p>Daily creator scores use the UTC day. The next cycle starts at midnight UTC.</p>
          <small>Next update: {nextUpdateLabel} (shown in your local timezone)</small>
        </div>
        <div className="ranking-update-clock" aria-live="off">
          {remaining === null
            ? <strong>—</strong>
            : <strong>{formatRemaining(remaining)}</strong>}
          <span>TIME REMAINING</span>
        </div>
      </section>

      <div className="ranking-tabs" role="tablist" aria-label="Ranking views">
        {(['Daily ranking', 'League', 'Ranking History'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={activeTab === tab ? 'active' : ''}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </div>

      {serviceError && <p className="ranking-service-error" role="status">{serviceError}</p>}
      {loading && <p className="ranking-loading">Refreshing Tikora rankings…</p>}

      {activeTab === 'Daily ranking' && (
        <section className="panel-card ranking-panel">
          <div className="ranking-section-heading">
            <div><span className="eyebrow">DAILY CREATOR RANKING</span><h2>Today’s top creators</h2><p>Positions are calculated from LIVE gift coins received during the selected UTC day.</p></div>
            <label className="ranking-date-field">Ranking date<input type="date" value={rankingDate} max={utcDate(new Date())} onChange={(event) => setRankingDate(event.target.value)} /></label>
          </div>
          <RankingRows rows={dailyRows} emptyText="No daily ranking entries for this date yet. Gifts received during a LIVE create the creator’s daily score." />
          <div className="ranking-panel-footer">
            <span>Daily points are recorded from completed gift transactions.</span>
            <button className="text-button" onClick={onOpenGifts}>Open Gift Gallery →</button>
          </div>
        </section>
      )}

      {activeTab === 'League' && (
        <div className="ranking-league-layout">
          <section className="panel-card ranking-panel">
            <div className="ranking-section-heading">
              <div><span className="eyebrow">LEAGUE DIVISIONS</span><h2>{currentTier.name} fragment rules</h2><p>Reference percentile bands for the selected division.</p></div>
              <span className={'league-tier-emblem tier-' + selectedTier}>{selectedTier}</span>
            </div>
            <div className="league-tier-tabs ranking-tier-tabs">
              {leagueTiers.map((tier) => (
                <button key={tier.id} type="button" className={selectedTier === tier.id ? 'active' : ''} onClick={() => setSelectedTier(tier.id)}>
                  League {tier.id}
                </button>
              ))}
            </div>
            <div className="ranking-fragment-grid">
              {currentTier.fragments.map((fragment) => (
                <div className="ranking-fragment-card" key={fragment.value}>
                  <span>◇ {fragment.value}</span><strong>{fragment.range}</strong>
                </div>
              ))}
            </div>
            <img className="ranking-reference-image" src={currentTier.reference} alt={currentTier.name + ' fragment percentile reference'} loading="lazy" />
            <div className="ranking-tier-progression">
              <h3>Division progression</h3>
              <div className="ranking-tier-progression-list">
                {tierProgression[selectedTier].map((value, index) => (
                  <span key={value} className={index === 0 ? 'first' : ''}>{value}{index < tierProgression[selectedTier].length - 1 && <i>›</i>}</span>
                ))}
              </div>
              <img className="ranking-reference-image progression-image" src={tierProgressionReference} alt="Reference progression from A3 to A1, B5 to B1, C5 to C1 and D5 to D1" loading="lazy" />
              {selectedTier === 'D' && <div className="ranking-lower-league-note"><strong>D2–D5 reference fragment bands</strong><img className="ranking-reference-image" src={lowerLeagueReference} alt="League D2 to D5 fragment rules" loading="lazy" /></div>}
            </div>
          </section>

          <section className="panel-card ranking-panel">
            <div className="ranking-section-heading"><div><span className="eyebrow">WEEKLY LEAGUE LEADERBOARD</span><h2>Top creators</h2><p>Gift coins received during the current UTC week.</p></div><span className="period-chip">This week</span></div>
            <RankingRows rows={leagueRows} emptyText="No League points have been recorded for this week yet." />
            <div className="ranking-panel-footer"><span>League standings are read from the weekly scoring ledger.</span><button className="text-button" onClick={onOpenGifts}>Send gifts →</button></div>
          </section>
        </div>
      )}

      {activeTab === 'Ranking History' && (
        <section className="panel-card ranking-panel">
          <div className="ranking-section-heading"><div><span className="eyebrow">PREVIOUS DAILY CYCLES</span><h2>Ranking History</h2><p>Top three creators retained for each of the last seven UTC dates.</p></div><span className="period-chip">Last 7 days</span></div>
          {historyByDate.length ? (
            <div className="ranking-history-grid">
              {historyByDate.map(([date, rows]) => (
                <article className="ranking-history-day" key={date}>
                  <h3>{new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(date + 'T12:00:00Z'))}</h3>
                  <RankingRows rows={rows} emptyText="No results recorded." />
                  <button className="text-button" onClick={() => { setRankingDate(date); setActiveTab('Daily ranking') }}>View full ranking →</button>
                </article>
              ))}
            </div>
          ) : (
            <div className="ranking-empty">Daily ranking history will appear here after gifts are recorded in completed LIVE sessions.</div>
          )}
        </section>
      )}

      <section className="ranking-badge-reference panel-card">
        <div><span className="eyebrow">RANK BADGES</span><h2>Daily ranking badge collection</h2><p>Badge artwork follows the supplied Temporary-Reference collection.</p></div>
        <div className="ranking-badge-strip">
          {dailyBadgeFiles.map((file, index) => <img key={file} src={dailyBadgeUrl(file)} alt={'Daily ranking badge reference ' + (index + 1)} loading="lazy" />)}
        </div>
        <img className="ranking-league-badge-reference" src={leagueBadgeReference} alt="Tikora League A, B, C and D progression reference" loading="lazy" />
      </section>
    </div>
  )
}
