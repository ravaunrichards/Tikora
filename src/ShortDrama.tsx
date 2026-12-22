import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import './ShortDrama.css'

type Series = { id: string; creator_id: string; title: string; synopsis: string; genre: string; cover_url: string | null; published: boolean; created_at: string }
type Episode = { id: string; series_id: string; creator_id: string; title: string; description: string; episode_number: number; video_url: string; thumbnail_url: string | null; duration_seconds: number | null; published: boolean; created_at: string }

export default function ShortDrama({ session }: { session: Session | null }) {
  const [series, setSeries] = useState<Series[]>([])
  const [episodes, setEpisodes] = useState<Episode[]>([])
  const [selectedSeries, setSelectedSeries] = useState<string>('all')
  const [tab, setTab] = useState<'discover' | 'library' | 'studio'>('discover')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [seriesTitle, setSeriesTitle] = useState('')
  const [synopsis, setSynopsis] = useState('')
  const [genre, setGenre] = useState('Drama')
  const [episodeTitle, setEpisodeTitle] = useState('')
  const [episodeDescription, setEpisodeDescription] = useState('')
  const [episodeFile, setEpisodeFile] = useState<File | null>(null)
  const [episodeSeriesId, setEpisodeSeriesId] = useState('')
  const [activeEpisode, setActiveEpisode] = useState<string | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    if (!supabase) { setLoading(false); return }
    setLoading(true)
    const [seriesResult, episodeResult] = await Promise.all([
      supabase.from('short_drama_series').select('*').eq('published', true).order('created_at', { ascending: false }),
      supabase.from('short_drama_episodes').select('*').eq('published', true).order('created_at', { ascending: false }),
    ])
    if (seriesResult.error || episodeResult.error) setNotice('Short Drama is not ready yet. Apply the Short Drama Supabase migration and verify its storage policies.')
    else {
      setSeries((seriesResult.data ?? []) as Series[])
      setEpisodes((episodeResult.data ?? []) as Episode[])
    }
    setLoading(false)
  }, [])

  useEffect(() => { void load() }, [load])

  async function createSeries(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !supabase) { setNotice('Sign in to create a drama series.'); return }
    setBusy(true); setNotice('')
    const { data, error } = await supabase.from('short_drama_series').insert({
      creator_id: session.user.id, title: seriesTitle.trim(), synopsis: synopsis.trim(), genre, published: true,
    }).select('id').single()
    setBusy(false)
    if (error) { setNotice(error.message); return }
    setSeriesTitle(''); setSynopsis('')
    setEpisodeSeriesId(data.id)
    setTab('studio')
    setNotice('Series created. Add your first episode.')
    await load()
  }

  async function publishEpisode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!session || !supabase) { setNotice('Sign in to publish an episode.'); return }
    if (!episodeFile || !episodeSeriesId) { setNotice('Choose a series and a video file.'); return }
    if (episodeFile.size > 250 * 1024 * 1024) { setNotice('Video must be 250 MB or smaller.'); return }
    if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(episodeFile.type)) { setNotice('Use an MP4, WebM or MOV video.'); return }
    setBusy(true); setNotice('')
    const path = session.user.id + '/' + crypto.randomUUID() + '-' + episodeFile.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const upload = await supabase.storage.from('short-drama-videos').upload(path, episodeFile, { contentType: episodeFile.type, upsert: false })
    if (upload.error) { setBusy(false); setNotice(upload.error.message); return }
    const videoUrl = supabase.storage.from('short-drama-videos').getPublicUrl(path).data.publicUrl
    const nextNumber = episodes.filter((episode) => episode.series_id === episodeSeriesId).length + 1
    const { error } = await supabase.from('short_drama_episodes').insert({
      series_id: episodeSeriesId, creator_id: session.user.id, title: episodeTitle.trim(),
      description: episodeDescription.trim(), episode_number: nextNumber, video_url: videoUrl, published: true,
    })
    setBusy(false)
    if (error) { setNotice('Video uploaded but episode metadata failed: ' + error.message); return }
    setEpisodeTitle(''); setEpisodeDescription(''); setEpisodeFile(null)
    if (fileInput.current) fileInput.current.value = ''
    setNotice('Episode published.')
    setTab('discover')
    await load()
  }

  const visibleEpisodes = episodes.filter((episode) => selectedSeries === 'all' || episode.series_id === selectedSeries)
  const ownedSeries = series.filter((item) => item.creator_id === session?.user.id)

  return <main className="short-drama-page">
    <header className="short-drama-header">
      <div><span className="short-drama-kicker">TIKORA ORIGINALS</span><h1>Short Drama</h1><p>Watch bite-sized stories, follow series and publish your own episodes.</p></div>
      <button className="short-drama-create" onClick={() => setTab('studio')}>＋ Create</button>
    </header>
    <nav className="short-drama-tabs" aria-label="Short Drama sections">
      <button className={tab === 'discover' ? 'active' : ''} onClick={() => setTab('discover')}>For you</button>
      <button className={tab === 'library' ? 'active' : ''} onClick={() => setTab('library')}>Series</button>
      <button className={tab === 'studio' ? 'active' : ''} onClick={() => setTab('studio')}>Creator studio</button>
    </nav>
    {notice && <p className="short-drama-notice" role="status">{notice}</p>}
    {!isSupabaseConfigured && <p className="short-drama-notice">Connect the Tikora backend to load and publish real episodes.</p>}
    {tab === 'studio' && <section className="short-drama-studio">
      <div className="short-drama-panel"><h2>Create a series</h2><p>Set up a story world before publishing episodes.</p>
        <form onSubmit={createSeries}>
          <label>Series title<input required maxLength={90} value={seriesTitle} onChange={(e) => setSeriesTitle(e.target.value)} placeholder="e.g. The Last Promise" /></label>
          <label>Synopsis<textarea maxLength={500} value={synopsis} onChange={(e) => setSynopsis(e.target.value)} placeholder="What is this story about?" /></label>
          <label>Genre<select value={genre} onChange={(e) => setGenre(e.target.value)}>{['Drama','Romance','Thriller','Comedy','Mystery','Action','Family','Caribbean stories'].map((item) => <option key={item}>{item}</option>)}</select></label>
          <button className="short-drama-submit" disabled={busy || !session}>{busy ? 'Saving…' : 'Create series'}</button>
        </form>
      </div>
      <div className="short-drama-panel"><h2>Publish an episode</h2><p>Vertical video works best. Supported: MP4, WebM and MOV, up to 250 MB.</p>
        <form onSubmit={publishEpisode}>
          <label>Series<select required value={episodeSeriesId} onChange={(e) => setEpisodeSeriesId(e.target.value)}><option value="">Choose a series</option>{ownedSeries.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <label>Episode title<input required maxLength={120} value={episodeTitle} onChange={(e) => setEpisodeTitle(e.target.value)} placeholder="Episode title" /></label>
          <label>Description<textarea maxLength={1000} value={episodeDescription} onChange={(e) => setEpisodeDescription(e.target.value)} placeholder="A short episode description" /></label>
          <label className="short-drama-file">Video file<input ref={fileInput} type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e: ChangeEvent<HTMLInputElement>) => setEpisodeFile(e.target.files?.[0] ?? null)} /></label>
          <button className="short-drama-submit" disabled={busy || !session || !episodeFile || !episodeSeriesId}>{busy ? 'Uploading…' : 'Publish episode'}</button>
        </form>
      </div>
    </section>}
    {tab === 'library' && <section className="short-drama-series-grid">
      {series.map((item) => <button className="short-drama-series-card" key={item.id} onClick={() => { setSelectedSeries(item.id); setTab('discover') }}>
        <span className="short-drama-cover">▶</span><strong>{item.title}</strong><small>{item.genre} · {episodes.filter((episode) => episode.series_id === item.id).length} episodes</small><p>{item.synopsis}</p>
      </button>)}
      {!loading && !series.length && <p className="short-drama-empty">No published series yet. Start a series in Creator studio.</p>}
    </section>}
    {tab === 'discover' && <section className="short-drama-watch">
      <div className="short-drama-filter"><span>Latest episodes</span><select value={selectedSeries} onChange={(e) => setSelectedSeries(e.target.value)}><option value="all">All series</option>{series.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div>
      {loading && <p className="short-drama-empty">Loading episodes…</p>}
      {!loading && !visibleEpisodes.length && <div className="short-drama-empty"><strong>Your next favourite story starts here.</strong><p>No episodes have been published yet.</p><button onClick={() => setTab('studio')}>Create a series</button></div>}
      {visibleEpisodes.map((episode) => <article className="short-drama-episode" key={episode.id}>
        <video controls playsInline preload="metadata" poster={episode.thumbnail_url ?? undefined} src={episode.video_url} onPlay={() => setActiveEpisode(episode.id)} onPause={() => setActiveEpisode((current) => current === episode.id ? null : current)} />
        <div className="short-drama-episode-info"><span>EPISODE {episode.episode_number}</span><h2>{episode.title}</h2><p>{episode.description}</p><small>{series.find((item) => item.id === episode.series_id)?.title ?? 'Tikora Short Drama'}</small></div>
      </article>)}
      {activeEpisode && <span className="short-drama-playing" aria-live="polite">Playing episode</span>}
    </section>}
  </main>
}
