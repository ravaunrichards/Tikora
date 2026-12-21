import { useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import {
  TIKORA_AUDIO_CATEGORIES, createAudioPreviewUrl, listVerifiedAudioAssets, loadAudioPreferences,
  saveAudioPreference, type AudioAsset, type TikoraAudioCategory,
} from './lib/audio-assets'

const categoryLabels: Record<TikoraAudioCategory, string> = {
  ringtones: 'Telephone ringtones', video_call_ringtones: 'Video-call ringtones',
  notifications: 'Notifications', messages: 'Messages & Messenger', voice_reactions: 'Human voices & reactions',
  laughter_applause: 'Laughter, cheering & applause', animals_wildlife: 'Animals & wildlife',
  vehicles_engines: 'Vehicles & engines', instruments: 'Musical instruments',
  environment_weather: 'Environment & weather', footsteps_movement: 'Footsteps & movement',
  household: 'Household & everyday', virtual_gifts: 'Virtual gifts', celebrations: 'Celebrations & parties',
  cultural_traditional: 'Cultural & traditional', jamaican_caribbean: 'Jamaican & Caribbean',
  interface_feedback: 'Interface feedback',
}

export default function AudioLibrary({ session }: { session: Session | null }) {
  const [assets, setAssets] = useState<AudioAsset[]>([])
  const [preferences, setPreferences] = useState<Record<string, string>>({})
  const [category, setCategory] = useState<TikoraAudioCategory>('ringtones')
  const [search, setSearch] = useState('')
  const [busy, setBusy] = useState(false)
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [notice, setNotice] = useState('Loading verified recordings…')
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null)

  useEffect(() => {
    let active = true
    if (!session) {
      setAssets([])
      setPreferences({})
      setNotice('Sign in to browse verified recordings and save your sound preferences.')
      return () => { active = false }
    }
    void (async () => {
      try {
        const rows = await listVerifiedAudioAssets()
        const saved = await loadAudioPreferences(session.user.id).catch(() => [])
        if (!active) return
        setAssets(rows)
        setPreferences(Object.fromEntries(saved.filter((item) => item.asset_id).map((item) => [item.category, item.asset_id as string])))
        setNotice(rows.length ? '' : 'No licensed, verified recordings have been published yet. Assets remain unavailable until their individual licences and files pass verification.')
      } catch (error) {
        if (!active) return
        setAssets([])
        setNotice(error instanceof Error
          ? 'Audio catalogue is unavailable. The database migration may still be pending: ' + error.message
          : 'Audio catalogue is unavailable until its database setup is complete.')
      }
    })()
    return () => { active = false }
  }, [session])

  useEffect(() => () => { audio?.pause(); if (audio) audio.src = '' }, [audio])

  const visible = useMemo(() => assets.filter((asset) =>
    asset.categories.includes(category) &&
    (asset.title + ' ' + asset.description + ' ' + asset.tags.join(' ')).toLowerCase().includes(search.trim().toLowerCase()),
  ), [assets, category, search])

  async function preview(asset: AudioAsset) {
    try {
      audio?.pause()
      const url = await createAudioPreviewUrl(asset)
      const player = new Audio(url)
      player.onended = () => setPlayingId(null)
      player.onerror = () => { setPlayingId(null); setNotice('This audio file could not be played.') }
      setAudio(player)
      setPlayingId(asset.id)
      await player.play()
      setNotice('')
    } catch (error) {
      setPlayingId(null)
      setNotice(error instanceof Error ? error.message : 'Audio preview failed.')
    }
  }

  async function choose(asset: AudioAsset) {
    if (!session) { setNotice('Sign in to save sound preferences.'); return }
    setBusy(true)
    try {
      await saveAudioPreference(session.user.id, category, asset.id)
      setPreferences((current) => ({ ...current, [category]: asset.id }))
      setNotice('Your ' + categoryLabels[category].toLowerCase() + ' preference has been saved.')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not save this sound preference.')
    } finally { setBusy(false) }
  }

  return <section className="panel-card tikora-audio-library" aria-labelledby="tikora-audio-heading">
    <div className="section-heading-row compact"><div><div className="eyebrow">REAL AUDIO LIBRARY</div><h2 id="tikora-audio-heading">Sounds &amp; Ringtones</h2></div><span className="period-chip">{assets.length} verified</span></div>
    <p className="studio-muted">Browse authentic recordings. Every selectable sound must have a verified source, licence and file checksum.</p>
    <label className="field-label" htmlFor="tikora-audio-category">Audio category</label>
    <select id="tikora-audio-category" className="text-field" value={category} onChange={(event) => setCategory(event.target.value as TikoraAudioCategory)}>
      {TIKORA_AUDIO_CATEGORIES.map((item) => <option key={item} value={item}>{categoryLabels[item]}</option>)}
    </select>
    <label className="field-label" htmlFor="tikora-audio-search">Search sounds</label>
    <input id="tikora-audio-search" className="text-field" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search verified recordings" />
    {preferences[category] && <p className="studio-note">Selected sound: {assets.find((asset) => asset.id === preferences[category])?.title ?? 'Saved preference'}</p>}
    {notice && <p className="studio-note" role="status">{notice}</p>}
    {visible.length > 0 && <div className="settings-toggle-list">
      {visible.map((asset) => <div className="audio-asset-row" key={asset.id}>
        <div className="audio-asset-info"><strong>{asset.title}</strong><small>{asset.source_name} · {Math.round(asset.duration_ms / 1000)}s · {asset.licence_name}</small><small>Original: {asset.original_filename}</small></div>
        <div className="audio-asset-actions">
          <button type="button" className="button button-soft" onClick={() => playingId === asset.id ? (audio?.pause(), setPlayingId(null)) : void preview(asset)}>{playingId === asset.id ? 'Stop' : 'Preview'}</button>
          <button type="button" className="button button-outline" disabled={!session || busy || preferences[category] === asset.id} onClick={() => void choose(asset)}>{preferences[category] === asset.id ? 'Selected' : 'Use sound'}</button>
        </div>
      </div>)}
    </div>}
    <p className="studio-note">Only active, licence-verified recordings are shown. Private storage access is enforced by Supabase. Unverified, synthetic and restricted assets are excluded.</p>
  </section>
}
