import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './short-drama.css'

type Series = { id: string; title: string; synopsis: string; genre: string; cover_url: string | null }
type Episode = { id: string; title: string; description: string; episode_number: number; video_url: string; thumbnail_url: string | null; duration_seconds: number | null }
const categories = ['All', 'Romance', 'Drama', 'Thriller', 'Comedy', 'Action', 'Mystery']

export default function ShortDrama({ session, onAuthRequired, onNotify }: { session: Session | null; onAuthRequired: () => void; onNotify: (message: string) => void }) {
  const db = supabase as any
  const [series, setSeries] = useState<Series[]>([])
  const [episodes, setEpisodes] = useState<Episode[]>([])
  const [active, setActive] = useState<Series | null>(null)
  const [episode, setEpisode] = useState<Episode | null>(null)
  const [category, setCategory] = useState('All')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [publishOpen, setPublishOpen] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [title, setTitle] = useState('')
  const [synopsis, setSynopsis] = useState('')
  const [genre, setGenre] = useState('Drama')
  const [episodeTitle, setEpisodeTitle] = useState('Episode 1')
  const [video, setVideo] = useState<File | null>(null)

  async function load() {
    if (!db) { setError('Connect Tikora to Supabase to load Short Drama.'); setLoading(false); return }
    setLoading(true); setError('')
    const result = await db.from('short_drama_series').select('id,title,synopsis,genre,cover_url').eq('published', true).order('created_at', { ascending: false }).limit(60)
    if (result.error) setError('Short Drama database setup is pending. The feature will appear after its migration is applied.')
    else setSeries(result.data ?? [])
    setLoading(false)
  }
  useEffect(() => { void load() }, [])
  const visible = useMemo(() => series.filter((item) => (category === 'All' || item.genre === category) && (item.title + ' ' + item.synopsis).toLowerCase().includes(query.toLowerCase())), [series, category, query])
  const videoUrl = (path: string) => db.storage.from('short-drama-videos').getPublicUrl(path).data.publicUrl

  async function openSeries(item: Series) {
    setActive(item); setEpisode(null)
    const result = await db.from('short_drama_episodes').select('id,title,description,episode_number,video_url,thumbnail_url,duration_seconds').eq('series_id', item.id).eq('published', true).order('episode_number')
    if (result.error) { onNotify('Could not load episodes.'); return }
    setEpisodes(result.data ?? [])
    if (result.data?.[0]) setEpisode(result.data[0])
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session) { onAuthRequired(); return }
    if (!video) { onNotify('Choose an episode video first.'); return }
    setPublishing(true)
    try {
      const created = await db.from('short_drama_series').insert({ creator_id: session.user.id, title: title.trim(), synopsis: synopsis.trim(), genre, published: true }).select('id').single()
      if (created.error) throw created.error
      const safeName = video.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      if (video.size > 250 * 1024 * 1024) throw new Error('Episode videos must be 250 MB or smaller.')
      const path = session.user.id + '/' + created.data.id + '/' + crypto.randomUUID() + '-' + safeName
      const uploaded = await db.storage.from('short-drama-videos').upload(path, video, { contentType: video.type, upsert: false })
      if (uploaded.error) throw uploaded.error
      const saved = await db.from('short_drama_episodes').insert({ series_id: created.data.id, creator_id: session.user.id, title: episodeTitle.trim(), description: '', episode_number: 1, video_url: videoUrl(path), published: true })
      if (saved.error) throw saved.error
      onNotify('Your Short Drama series and first episode are published.')
      setPublishOpen(false); setTitle(''); setSynopsis(''); setEpisodeTitle('Episode 1'); setVideo(null); await load()
    } catch (cause) { onNotify(cause instanceof Error ? cause.message : 'Publishing failed.') }
    finally { setPublishing(false) }
  }

  if (active) return <div className="short-drama-page">
    <div className="short-drama-topline"><button className="short-drama-back" onClick={() => { setActive(null); setEpisode(null) }}>← All dramas</button><span className="short-drama-brand">TIKORA · SHORT DRAMA</span></div>
    <div className="short-drama-watch-layout"><section className="short-drama-player-wrap">
      {episode ? <video className="short-drama-player" src={episode.video_url} controls playsInline autoPlay onEnded={() => { const next = episodes.find((item) => item.episode_number === episode.episode_number + 1); if (next) setEpisode(next) }} /> : <div className="short-drama-empty">No published episodes yet.</div>}
      <div className="short-drama-player-caption"><span>{active.genre} · {episodes.length} episodes</span><h1>{active.title}</h1><p>{episode?.title ?? active.synopsis}</p></div>
    </section><aside className="short-drama-episode-panel"><h2>Episodes</h2><p>{active.synopsis}</p>{episodes.map((item) => <button key={item.id} className={'short-drama-episode' + (episode?.id === item.id ? ' active' : '')} onClick={() => setEpisode(item)}><b>{String(item.episode_number).padStart(2, '0')}</b><span><strong>{item.title}</strong><small>{item.duration_seconds ? Math.ceil(item.duration_seconds / 60) + ' min' : 'Short episode'}</small></span>▶</button>)}</aside></div>
  </div>

  return <div className="short-drama-page">
    <header className="short-drama-header"><div><span className="short-drama-eyebrow">TIKORA ORIGINALS & COMMUNITY SERIES</span><h1>Short Drama</h1><p>Big stories. Short episodes. Discover your next obsession.</p></div><button className="button button-primary" onClick={() => session ? setPublishOpen(true) : onAuthRequired()}>＋ Publish a drama</button></header>
    <div className="short-drama-toolbar"><label className="short-drama-search">⌕ <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search dramas and stories" /></label><div className="short-drama-categories">{categories.map((item) => <button key={item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div></div>
    <section className="short-drama-feature-banner"><div><span>WATCH THE STORY UNFOLD</span><h2>Discover your next obsession.</h2><p>Explore bite-sized series from creators across Tikora.</p></div><b>▶</b></section>
    <section className="short-drama-library"><div className="short-drama-section-heading"><div><span>MADE FOR YOUR NEXT BREAK</span><h2>{query ? 'Search results' : category === 'All' ? 'Popular dramas' : category + ' dramas'}</h2></div><small>{visible.length} series</small></div>
      {loading ? <div className="short-drama-empty">Loading dramas…</div> : error ? <div className="short-drama-empty">{error}</div> : visible.length ? <div className="short-drama-grid">{visible.map((item) => <button key={item.id} className="short-drama-card" onClick={() => void openSeries(item)}><span className="short-drama-cover">{item.cover_url ? <img src={item.cover_url} alt="" /> : <b>T</b>}<i>▶</i><small>{item.genre}</small></span><strong>{item.title}</strong><span>{item.synopsis}</span></button>)}</div> : <div className="short-drama-empty"><strong>No dramas published yet.</strong><span>Be the first creator to publish a Tikora Short Drama series.</span><button className="button button-outline" onClick={() => session ? setPublishOpen(true) : onAuthRequired()}>Publish the first drama</button></div>}
    </section>
    {publishOpen && <div className="short-drama-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPublishOpen(false) }}><form className="short-drama-publish-modal" onSubmit={(event) => void publish(event)}><div className="short-drama-section-heading"><div><span>CREATOR STUDIO</span><h2>Publish a Short Drama</h2></div><button type="button" onClick={() => setPublishOpen(false)}>×</button></div>
      <label>Series title<input required maxLength={90} value={title} onChange={(event) => setTitle(event.target.value)} /></label><label>Synopsis<textarea maxLength={500} value={synopsis} onChange={(event) => setSynopsis(event.target.value)} /></label><label>Genre<select value={genre} onChange={(event) => setGenre(event.target.value)}>{categories.slice(1).map((item) => <option key={item}>{item}</option>)}</select></label><label>First episode title<input required maxLength={90} value={episodeTitle} onChange={(event) => setEpisodeTitle(event.target.value)} /></label><label>Episode video<input required type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(event) => setVideo(event.target.files?.[0] ?? null)} /></label><p className="short-drama-upload-note">Upload only video you own or have permission to publish. MP4, WebM and MOV supported.</p><button className="button button-primary" disabled={publishing}>{publishing ? 'Publishing…' : 'Publish series and episode'}</button>
    </form></div>}
  </div>
}
