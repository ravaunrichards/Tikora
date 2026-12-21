import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import './audio-library.css'

type Category = { category_id: string; display_name: string; description: string | null; sort_order: number }
type Asset = {
  id: string; title: string; description: string | null; mime_type: string
  file_size_bytes: number; duration_ms: number; sample_rate_hz: number; channels: number
  categories: string[]; tags: string[]; attribution_required: boolean
}
type Preference = { category: string; asset_id: string | null; enabled: boolean; updated_at: string }
type Details = {
  available: boolean
  asset?: Asset
  version?: { version_number: number; sha256: string; file_size_bytes: number; duration_ms: number; sample_rate_hz: number; channels: number }
  licence?: { licence_name: string; licence_version: string | null; licence_url: string; attribution_required: boolean; attribution_text: string | null; copyright_owner: string | null }
}
type Api<T> = T & { error?: string }

async function audioApi<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Tikora is not connected to its audio service.')
  const { data, error } = await supabase.functions.invoke('audio-catalog-api', { body })
  if (error) throw new Error(error.message || 'Audio service request failed.')
  if (!data) throw new Error('The audio service returned an empty response.')
  const result = data as Api<T>
  if (result.error) throw new Error(result.error)
  return result
}
function durationLabel(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}
function bytesLabel(bytes: number) {
  return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${(bytes / 1024).toFixed(1)} KB`
}

export default function AudioLibrary({ session }: { session: Session | null }) {
  const [categories, setCategories] = useState<Category[]>([])
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [assets, setAssets] = useState<Asset[]>([])
  const [total, setTotal] = useState(0)
  const [preferences, setPreferences] = useState<Preference[]>([])
  const [selected, setSelected] = useState<Asset | null>(null)
  const [details, setDetails] = useState<Details | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [playbackError, setPlaybackError] = useState('')
  const [playingId, setPlayingId] = useState('')
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.85)
  const playerRef = useRef<HTMLAudioElement | null>(null)
  const activeCategory = category || categories[0]?.category_id || ''
  const currentPreference = useMemo(
    () => preferences.find(item => item.category === activeCategory && item.enabled && item.asset_id),
    [preferences, activeCategory],
  )

  const loadCategories = useCallback(async () => {
    const response = await audioApi<{ categories: Category[] }>({ action: 'categories' })
    setCategories(response.categories ?? [])
    setCategory(value => value || response.categories?.[0]?.category_id || '')
  }, [])
  const loadPreferences = useCallback(async () => {
    if (!session) { setPreferences([]); return }
    const response = await audioApi<{ preferences: Preference[] }>({ action: 'preferences_get' })
    setPreferences(response.preferences ?? [])
  }, [session])
  const loadAssets = useCallback(async (searchText: string, categoryId: string) => {
    setLoading(true)
    setError('')
    try {
      const response = await audioApi<{ assets: Asset[]; total: number }>({
        action: 'search', query: searchText.trim(), category: categoryId, limit: 50, offset: 0,
      })
      setAssets(response.assets ?? [])
      setTotal(response.total ?? 0)
      setSelected(current => current && response.assets?.some(asset => asset.id === current.id)
        ? response.assets.find(asset => asset.id === current.id) ?? null : null)
    } catch (cause) {
      setAssets([])
      setTotal(0)
      setError(cause instanceof Error ? cause.message : 'Could not load approved recordings.')
    } finally { setLoading(false) }
  }, [])

  useEffect(() => {
    let active = true
    if (!session) {
      setCategories([])
      setPreferences([])
      setAssets([])
      setTotal(0)
      setLoading(false)
      setError('Sign in to browse the authenticated audio library and save sound preferences.')
      return () => { active = false }
    }
    void Promise.all([loadCategories(), loadPreferences()]).catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : 'Audio library initialization failed.')
    })
    return () => { active = false }
  }, [loadCategories, loadPreferences, session])
  useEffect(() => {
    if (!activeCategory) return
    const timer = window.setTimeout(() => { void loadAssets(query, activeCategory) }, 250)
    return () => window.clearTimeout(timer)
  }, [query, activeCategory, loadAssets])
  useEffect(() => {
    if (!selected) { setDetails(null); return }
    let active = true
    setDetailsLoading(true)
    void audioApi<Details>({ action: 'metadata', assetId: selected.id })
      .then(result => { if (active) setDetails(result) })
      .catch(() => { if (active) setDetails({ available: false }) })
      .finally(() => { if (active) setDetailsLoading(false) })
    return () => { active = false }
  }, [selected])
  useEffect(() => { if (playerRef.current) playerRef.current.volume = volume }, [volume])
  useEffect(() => () => { playerRef.current?.pause(); playerRef.current = null }, [])

  async function preview(asset: Asset) {
    setPlaybackError('')
    if (playingId === asset.id && playerRef.current) {
      if (playerRef.current.paused) {
        try { await playerRef.current.play(); setPlayingId(asset.id) }
        catch { setPlaybackError('Your device blocked playback. Tap play again to allow audio.') }
      } else { playerRef.current.pause(); setPlayingId('') }
      return
    }
    playerRef.current?.pause()
    setPlayingId('')
    try {
      if (!supabase) throw new Error('Tikora is not connected to its audio service.')
      const { data, error: accessError } = await supabase.functions.invoke('audio-asset-access', {
        body: { assetId: asset.id, action: 'preview', expiresIn: 300 },
      })
      if (accessError) throw accessError
      const url = (data as { url?: string } | null)?.url
      if (!url) throw new Error('The secure preview service did not return an audio URL.')
      const player = new Audio(url)
      player.volume = volume
      player.preload = 'metadata'
      player.ontimeupdate = () => setCurrentTime(player.currentTime)
      player.onloadedmetadata = () => setDuration(Number.isFinite(player.duration) ? player.duration : asset.duration_ms / 1000)
      player.onended = () => { if (playerRef.current === player) { setPlayingId(''); setCurrentTime(0) } }
      player.onerror = () => { setPlaybackError('This recording could not be played on this device.'); setPlayingId('') }
      playerRef.current = player
      await player.play()
      setDuration(Number.isFinite(player.duration) && player.duration > 0 ? player.duration : asset.duration_ms / 1000)
      setPlayingId(asset.id)
    } catch (cause) {
      setPlayingId('')
      setPlaybackError(cause instanceof Error ? cause.message : 'Audio preview failed.')
    }
  }

  async function choose(asset: Asset) {
    if (!session) { setError('Sign in to save your sound preferences.'); return }
    setSaving(true)
    setError('')
    try {
      const response = await audioApi<{ preference: Preference }>({
        action: 'preferences_set', category: activeCategory, assetId: asset.id, enabled: true,
      })
      setPreferences(current => [...current.filter(item => item.category !== activeCategory), response.preference])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this sound preference.')
    } finally { setSaving(false) }
  }

  function seek(value: number) {
    if (!playerRef.current || !Number.isFinite(value)) return
    playerRef.current.currentTime = value
    setCurrentTime(value)
  }

  return <section className="panel-card tikora-audio-library" aria-labelledby="tikora-audio-heading">
    <div className="section-heading-row compact">
      <div><div className="eyebrow">SOUND & PERSONALIZATION</div><h2 id="tikora-audio-heading">Audio library</h2></div>
      <span className="period-chip">{total} available</span>
    </div>
    <p className="studio-muted">Browse authentic recordings, preview the original audio and select sounds for calls, notifications and messages. Only verified and licensed recordings are listed.</p>
    <div className="audio-library-toolbar">
      <label className="audio-search"><span aria-hidden="true">⌕</span><span className="sr-only">Search audio recordings</span>
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search approved sounds…" />
      </label>
      <button type="button" className="button button-soft" onClick={() => { void loadAssets(query, activeCategory); void loadPreferences() }}>Refresh</button>
    </div>
    <div className="audio-category-tabs" role="tablist" aria-label="Audio categories">
      {categories.map(item => <button key={item.category_id} type="button" role="tab"
        aria-selected={activeCategory === item.category_id} className={activeCategory === item.category_id ? 'active' : ''}
        onClick={() => setCategory(item.category_id)}>{item.display_name}</button>)}
    </div>
    {!session && <p className="studio-note">Sign in is required to browse approved recordings and synchronize sound preferences.</p>}
    {error && <div className="audio-library-alert" role="alert">{error}</div>}
    <div className="audio-library-content">
      <div className="audio-library-results" aria-live="polite">
        {loading ? <div className="audio-library-state"><span className="audio-spinner" aria-hidden="true" />Loading approved recordings…</div>
          : assets.length === 0 ? <div className="audio-library-state">
            <span className="audio-empty-icon" aria-hidden="true">♫</span>
            <strong>{query ? 'No matching recordings' : 'No approved recordings yet'}</strong>
            <p>{query ? 'Try another search or category.' : 'No acquired, licence-approved and technically verified recordings are published in this category yet. New uploads remain hidden until they pass review.'}</p>
          </div>
          : <div className="audio-asset-list">{assets.map(asset => {
            const chosen = currentPreference?.asset_id === asset.id
            const playing = playingId === asset.id
            return <article key={asset.id} className={`audio-asset-row ${selected?.id === asset.id ? 'focused' : ''}`}>
              <button type="button" className="audio-asset-main" aria-pressed={selected?.id === asset.id} onClick={() => setSelected(asset)}>
                <span className="audio-asset-art" aria-hidden="true">♫</span>
                <span className="audio-asset-copy"><strong>{asset.title}</strong>
                  <small>{asset.categories.map(id => categories.find(item => item.category_id === id)?.display_name ?? id).join(' · ')}</small>
                  <small>{durationLabel(asset.duration_ms)} · {bytesLabel(asset.file_size_bytes)} · {asset.sample_rate_hz.toLocaleString()} Hz</small>
                </span>
                {chosen && <span className="audio-selected-tag">Selected</span>}
              </button>
              <button type="button" className="audio-play-button" aria-label={playing ? `Pause ${asset.title}` : `Preview ${asset.title}`}
                aria-pressed={playing} onClick={() => void preview(asset)}>{playing ? 'Ⅱ' : '▶'}</button>
            </article>
          })}</div>}
      </div>
      <aside className="audio-asset-details" aria-label="Selected recording details">
        {!selected ? <div className="audio-detail-placeholder"><strong>Select a recording</strong><span>Licence, attribution and technical details appear here.</span></div>
          : detailsLoading ? <div className="audio-library-state compact-state">Loading recording details…</div>
          : details?.available && details.asset && details.licence && details.version ? <>
            <div className="eyebrow">RECORDING DETAILS</div><h3>{details.asset.title}</h3>
            <p>{details.asset.description || 'No additional description supplied.'}</p>
            <dl className="audio-metadata">
              <div><dt>Format</dt><dd>{details.asset.mime_type}</dd></div>
              <div><dt>Duration</dt><dd>{durationLabel(details.version.duration_ms)}</dd></div>
              <div><dt>File size</dt><dd>{bytesLabel(details.version.file_size_bytes)}</dd></div>
              <div><dt>Sample rate</dt><dd>{details.version.sample_rate_hz.toLocaleString()} Hz</dd></div>
              <div><dt>Channels</dt><dd>{details.version.channels}</dd></div>
              <div><dt>Version</dt><dd>{details.version.version_number}</dd></div>
              <div><dt>Licence</dt><dd>{details.licence.licence_name}{details.licence.licence_version ? ` ${details.licence.licence_version}` : ''}</dd></div>
              <div><dt>Copyright owner</dt><dd>{details.licence.copyright_owner || 'Not specified'}</dd></div>
            </dl>
            <a href={details.licence.licence_url} target="_blank" rel="noreferrer">Read licence terms ↗</a>
            {details.licence.attribution_required && <div className="audio-attribution"><strong>Attribution required</strong><p>{details.licence.attribution_text || 'Attribution details were not supplied.'}</p></div>}
            {session && <button type="button" className="button button-primary full-button" disabled={saving || currentPreference?.asset_id === selected.id}
              onClick={() => void choose(selected)}>{saving ? 'Saving…' : currentPreference?.asset_id === selected.id ? 'Selected for this category' : 'Use this sound'}</button>}
          </> : <div className="audio-detail-placeholder"><strong>Recording unavailable</strong><span>This recording is no longer available. Refresh the catalogue to see currently approved recordings.</span></div>}
      </aside>
    </div>
    {playingId && <div className="audio-now-playing">
      <div className="audio-now-playing-title"><span className="audio-live-dot" />Now playing <strong>{assets.find(item => item.id === playingId)?.title}</strong></div>
      <div className="audio-progress-row">
        <span>{durationLabel(currentTime * 1000)}</span>
        <input aria-label="Playback position" type="range" min="0" max={Math.max(duration, 0.1)} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={event => seek(Number(event.target.value))} />
        <span>{durationLabel(duration * 1000)}</span>
        <label className="audio-volume"><span aria-hidden="true">◖</span><input aria-label="Playback volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={event => setVolume(Number(event.target.value))} /></label>
      </div>
    </div>}
    {playbackError && <div className="audio-library-alert" role="alert">{playbackError}</div>}
  </section>
}
