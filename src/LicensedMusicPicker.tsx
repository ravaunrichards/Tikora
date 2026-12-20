import { useState } from 'react'
import { tikoraApi, tikoraApiBlob } from './lib/api'

type Track = {
  id: string
  title: string
  mainArtists?: string[]
  length?: number
  bpm?: number
  moods?: Array<{ id: string; name: string }>
  images?: { default?: string; S?: string; M?: string }
  isExplicit?: boolean
  isPreviewOnly?: boolean
}

type Props = {
  disabled?: boolean
  onSelect: (file: File, track: Track) => void
}

export default function LicensedMusicPicker({ disabled = false, onSelect }: Props) {
  const [term, setTerm] = useState('')
  const [tracks, setTracks] = useState<Track[]>([])
  const [busy, setBusy] = useState(false)
  const [downloadingId, setDownloadingId] = useState('')

  async function search(event: React.FormEvent) {
    event.preventDefault()
    if (busy || !term.trim()) return
    setBusy(true)
    try {
      const result = await tikoraApi<{ tracks?: Track[] }>('/v1/media/music/search?term=' + encodeURIComponent(term.trim()) + '&limit=20')
      setTracks(result.tracks ?? [])
      if (!result.tracks?.length) throw new Error('No licensed tracks matched that search.')
    } catch (error) {
      setTracks([])
      throw error
    } finally { setBusy(false) }
  }

  async function choose(track: Track) {
    if (disabled || downloadingId) return
    setDownloadingId(track.id)
    try {
      const blob = await tikoraApiBlob('/v1/media/music/tracks/' + encodeURIComponent(track.id) + '/download?quality=high')
      if (!blob.size) throw new Error('The licensed music download was empty.')
      const file = new File([blob], 'epidemic-' + track.id + '.mp3', { type: 'audio/mpeg' })
      onSelect(file, track)
    } catch (error) {
      window.dispatchEvent(new CustomEvent('tikora-notice', { detail: error instanceof Error ? error.message : 'Licensed track download failed.' }))
    } finally { setDownloadingId('') }
  }

  return (
    <section className="licensed-music-picker">
      <div className="eyebrow">LICENSED MUSIC CATALOGUE</div>
      <p>Search the Epidemic Sound catalogue. Selected tracks are downloaded through Tikora’s authenticated media service.</p>
      <form onSubmit={(event) => { void search(event).catch((error) => window.dispatchEvent(new CustomEvent('tikora-notice', { detail: error instanceof Error ? error.message : 'Music search failed.' }))) }}>
        <input className="text-field" value={term} onChange={(event) => setTerm(event.target.value)} maxLength={500} placeholder="Search mood, genre, artist or video idea" disabled={disabled || busy} />
        <button className="button button-outline" type="submit" disabled={disabled || busy || !term.trim()}>{busy ? 'Searching…' : 'Search music'}</button>
      </form>
      {tracks.map((track) => <article className="licensed-music-track" key={track.id}>
        {track.images?.S && <img src={track.images.S} alt="" loading="lazy" />}
        <div><strong>{track.title}</strong><small>{(track.mainArtists ?? []).join(', ') || 'Epidemic Sound'} · {track.length ? Math.round(track.length / 60) + ' min' : 'Track'}{track.bpm ? ' · ' + track.bpm + ' BPM' : ''}</small><small>{(track.moods ?? []).map((mood) => mood.name).join(' · ')}</small></div>
        <button type="button" className="button button-primary" disabled={disabled || Boolean(downloadingId)} onClick={() => void choose(track)}>{downloadingId === track.id ? 'Downloading…' : 'Use track'}</button>
      </article>)}
      <small>Provider API access and an active commercial licence are required for production publishing. Track downloads consume provider credits; exports are reported to the provider.</small>
    </section>
  )
}
