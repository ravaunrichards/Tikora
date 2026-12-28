import { useEffect, useMemo, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import './media-player.css'

type MediaKind = 'audio' | 'video'
type MediaTrack = { id: string; title: string; artist: string; album: string; kind: MediaKind; file?: File; url: string; source: 'device' | 'online'; favorite: boolean }
type View = 'music' | 'videos'
const AUDIO_EXT = /\.(mp3|wav|m4a|aac|flac|ogg|oga|opus|aiff|aif|ape|wma|amr|mid|midi)$/i
const VIDEO_EXT = /\.(mp4|m4v|mkv|webm|mov|avi|wmv|flv|mpeg|mpg|3gp|ts|vob)$/i
const audioAccept = 'audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.aiff,.ape,.wma,.amr,.mid,.midi'
const videoAccept = 'video/*,.mp4,.m4v,.mkv,.webm,.mov,.avi,.wmv,.flv,.mpeg,.mpg,.3gp,.ts,.vob'
function formatTime(value: number) { if (!Number.isFinite(value) || value < 0) return '0:00'; const seconds = Math.floor(value); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` }
function mediaKind(file: File): MediaKind | null { if (file.type.startsWith('video/') || VIDEO_EXT.test(file.name)) return 'video'; if (file.type.startsWith('audio/') || AUDIO_EXT.test(file.name)) return 'audio'; return null }
function trackFromFile(file: File): MediaTrack | null {
  const kind = mediaKind(file); if (!kind) return null
  return { id: `local-${crypto.randomUUID()}`, title: file.name.replace(/\.[^.]+$/, ''), artist: 'Unknown artist', album: 'Device library', kind, file, url: URL.createObjectURL(file), source: 'device', favorite: false }
}
function trackFromUrl(value: string): MediaTrack | null {
  const clean = value.trim(); if (!/^https?:\/\//i.test(clean)) return null
  const path = clean.split('?')[0].split('#')[0]
  const kind: MediaKind = VIDEO_EXT.test(path) ? 'video' : 'audio'
  const filename = path.split('/').filter(Boolean).pop() || 'Online media'
  return { id: `online-${crypto.randomUUID()}`, title: decodeURIComponent(filename).replace(/\.[^.]+$/, ''), artist: 'Online source', album: 'Network media', kind, url: clean, source: 'online', favorite: false }
}

export default function MediaPlayer({ session }: { session: Session | null }) {
  const [library, setLibrary] = useState<MediaTrack[]>([])
  const [view, setView] = useState<View>('music')
  const [activeId, setActiveId] = useState('')
  const [query, setQuery] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [sortBy, setSortBy] = useState<'title' | 'artist' | 'album'>('title')
  const [urlInput, setUrlInput] = useState('')
  const [error, setError] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.85)
  const [shuffle, setShuffle] = useState(false)
  const [repeat, setRepeat] = useState(false)
  const [playlistName, setPlaylistName] = useState('')
  const [playlists, setPlaylists] = useState<Record<string, string[]>>({})
  const [activePlaylist, setActivePlaylist] = useState('')
  const [autoPlay, setAutoPlay] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const animationRef = useRef<number>(0)
  const libraryRef = useRef(library)
  const activeTrack = library.find(item => item.id === activeId) ?? null
  const visibleTracks = useMemo(() => library.filter(item => item.kind === (view === 'music' ? 'audio' : 'video')).filter(item => !favoritesOnly || item.favorite).filter(item => `${item.title} ${item.artist} ${item.album}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => a[sortBy].localeCompare(b[sortBy])), [library, view, favoritesOnly, query, sortBy])

  useEffect(() => { libraryRef.current = library }, [library])
  useEffect(() => () => {
    libraryRef.current.forEach(item => { if (item.source === 'device') URL.revokeObjectURL(item.url) })
    cancelAnimationFrame(animationRef.current)
    void audioContextRef.current?.close()
  }, [])
  useEffect(() => {
    const player = activeTrack?.kind === 'video' ? videoRef.current : audioRef.current
    if (!player || !activeTrack) return
    player.volume = volume
    if (autoPlay) { setAutoPlay(false); void player.play().then(() => setIsPlaying(true)).catch(() => { setIsPlaying(false); setError('Playback was blocked or this format is not supported by the current browser. Try another file or a compatible stream URL.') }) }
  }, [activeId, activeTrack, autoPlay, volume])
  useEffect(() => {
    const player = activeTrack?.kind === 'video' ? videoRef.current : audioRef.current
    if (!player) return
    const update = () => { setCurrentTime(player.currentTime || 0); setDuration(Number.isFinite(player.duration) ? player.duration : 0) }
    player.addEventListener('timeupdate', update); player.addEventListener('loadedmetadata', update); player.addEventListener('ended', nextTrack)
    return () => { player.removeEventListener('timeupdate', update); player.removeEventListener('loadedmetadata', update); player.removeEventListener('ended', nextTrack) }
  }, [activeId, library, shuffle, repeat])

  function addFiles(files: FileList | null) {
    if (!files) return
    const accepted = Array.from(files).map(trackFromFile).filter((item): item is MediaTrack => Boolean(item))
    if (!accepted.length) { setError('No supported audio or video files were selected.'); return }
    setError('')
    setLibrary(current => { const next = [...current, ...accepted]; if (!activeId && next.length) { const first = next[0]; setView(first.kind === 'audio' ? 'music' : 'videos'); setActiveId(first.id) } return next })
  }
  function addOnline() {
    const track = trackFromUrl(urlInput)
    if (!track) { setError('Enter a valid direct HTTP or HTTPS media URL.'); return }
    setLibrary(current => [...current, track]); setView(track.kind === 'audio' ? 'music' : 'videos'); setActiveId(track.id); setAutoPlay(true); setUrlInput(''); setError('')
  }
  function chooseTrack(track: MediaTrack) {
    if (activeTrack?.id !== track.id) { setActiveId(track.id); setView(track.kind === 'audio' ? 'music' : 'videos'); setAutoPlay(true) }
    else void togglePlayback()
  }
  async function togglePlayback() {
    const player = activeTrack?.kind === 'video' ? videoRef.current : audioRef.current
    if (!player) return
    try { if (player.paused) { await player.play(); setIsPlaying(true); if (activeTrack?.kind === 'audio') startVisualizer(player) } else { player.pause(); setIsPlaying(false) }; setError('') }
    catch { setError('Playback could not start. The browser may not support this codec or the source may be unavailable.') }
  }
  function startVisualizer(player: HTMLAudioElement) {
    try {
      const Context = window.AudioContext
      if (!Context || !canvasRef.current) return
      if (!audioContextRef.current) { const context = new Context(); const analyser = context.createAnalyser(); analyser.fftSize = 128; const source = context.createMediaElementSource(player); source.connect(analyser); analyser.connect(context.destination); audioContextRef.current = context; analyserRef.current = analyser }
      void audioContextRef.current.resume()
      const analyser = analyserRef.current; const canvas = canvasRef.current; const context = canvas?.getContext('2d')
      if (!analyser || !canvas || !context) return
      const data = new Uint8Array(analyser.frequencyBinCount)
      const draw = () => { animationRef.current = requestAnimationFrame(draw); analyser.getByteFrequencyData(data); const width = canvas.width; const height = canvas.height; context.clearRect(0, 0, width, height); const gap = 4; const barWidth = Math.max(2, (width - gap * data.length) / data.length); data.forEach((value, index) => { const barHeight = Math.max(3, value / 255 * height); const x = index * (barWidth + gap); const gradient = context.createLinearGradient(0, height, 0, height - barHeight); gradient.addColorStop(0, '#6d5dfc'); gradient.addColorStop(1, '#41d9c5'); context.fillStyle = gradient; context.beginPath(); context.roundRect(x, height - barHeight, barWidth, barHeight, 4); context.fill() }) }
      cancelAnimationFrame(animationRef.current); draw()
    } catch { /* Audio playback remains available without visualization. */ }
  }
  function nextTrack() {
    if (repeat && activeTrack) { const player = activeTrack.kind === 'video' ? videoRef.current : audioRef.current; if (player) { player.currentTime = 0; void player.play(); return } }
    const queue = library.filter(item => item.kind === (view === 'music' ? 'audio' : 'video'))
    if (!queue.length) { setIsPlaying(false); return }
    const currentIndex = queue.findIndex(item => item.id === activeId)
    const next = shuffle ? queue[Math.floor(Math.random() * queue.length)] : queue[(currentIndex + 1) % queue.length]
    if (next && next.id !== activeId) { setActiveId(next.id); setAutoPlay(true) }
    else if (next) { const player = next.kind === 'video' ? videoRef.current : audioRef.current; if (player) { player.currentTime = 0; void player.play() } }
  }
  function previousTrack() { const queue = library.filter(item => item.kind === (view === 'music' ? 'audio' : 'video')); if (!queue.length) return; const index = queue.findIndex(item => item.id === activeId); const previous = queue[(index - 1 + queue.length) % queue.length]; if (previous) { setActiveId(previous.id); setAutoPlay(true) } }
  function seek(value: number) { const player = activeTrack?.kind === 'video' ? videoRef.current : audioRef.current; if (player && Number.isFinite(value)) { player.currentTime = value; setCurrentTime(value) } }
  function toggleFavorite(id: string) { setLibrary(current => current.map(item => item.id === id ? { ...item, favorite: !item.favorite } : item)) }
  function createPlaylist() { const name = playlistName.trim(); if (!name) return; setPlaylists(current => ({ ...current, [name]: current[name] ?? [] })); setActivePlaylist(name); setPlaylistName('') }
  function addToPlaylist() { if (!activePlaylist || !activeTrack) return; setPlaylists(current => ({ ...current, [activePlaylist]: Array.from(new Set([...(current[activePlaylist] ?? []), activeTrack.id])) })) }
  const musicCount = library.filter(item => item.kind === 'audio').length
  const videoCount = library.filter(item => item.kind === 'video').length

  return <main className="tikora-media-player" aria-label="TIKORA Media Player">
    <header className="tmp-header"><div><span className="tmp-eyebrow">TIKORA ENTERTAINMENT</span><h1>Media Player</h1><p>One library for your music, videos and online media.</p></div><div className="tmp-account">{session ? 'TIKORA account connected' : 'Local playback · Sign-in optional'}</div></header>
    <div className="tmp-mode-tabs" role="tablist" aria-label="Media type"><button type="button" role="tab" aria-selected={view === 'music'} className={view === 'music' ? 'active' : ''} onClick={() => { setView('music'); setFavoritesOnly(false) }}>♫ Music <span>{musicCount}</span></button><button type="button" role="tab" aria-selected={view === 'videos'} className={view === 'videos' ? 'active' : ''} onClick={() => { setView('videos'); setFavoritesOnly(false) }}>▣ Videos <span>{videoCount}</span></button></div>
    <section className="tmp-source-panel"><label className="tmp-import-button">＋ Add from device<input type="file" multiple accept={view === 'music' ? audioAccept : videoAccept} onChange={event => { addFiles(event.target.files); event.currentTarget.value = '' }} /></label><label className="tmp-import-button tmp-folder-button">▤ Choose folder<input type="file" multiple {...({ webkitdirectory: '', directory: '' } as Record<string, string>)} onChange={event => { addFiles(event.target.files); event.currentTarget.value = '' }} /></label><div className="tmp-online-input"><input aria-label="Direct media URL" value={urlInput} onChange={event => setUrlInput(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') addOnline() }} placeholder="Paste a direct audio or video URL" /><button type="button" onClick={addOnline}>Play URL</button></div></section>
    {error && <div className="tmp-error" role="alert">{error}</div>}
    <div className="tmp-layout"><section className="tmp-library"><div className="tmp-library-heading"><div><span className="tmp-eyebrow">{view === 'music' ? 'YOUR MUSIC' : 'YOUR VIDEOS'}</span><h2>{view === 'music' ? 'Library' : 'Video library'}</h2></div><span className="tmp-count">{visibleTracks.length} items</span></div>
      <div className="tmp-filters"><input type="search" aria-label="Search media" placeholder="Search title, artist or album" value={query} onChange={event => setQuery(event.target.value)} /><select aria-label="Sort media" value={sortBy} onChange={event => setSortBy(event.target.value as typeof sortBy)}><option value="title">Title</option><option value="artist">Artist</option><option value="album">Album</option></select><button type="button" className={favoritesOnly ? 'selected' : ''} onClick={() => setFavoritesOnly(value => !value)}>♡ Favorites</button></div>
      {visibleTracks.length === 0 ? <div className="tmp-empty"><span>{view === 'music' ? '♫' : '▣'}</span><strong>Your {view} library is ready</strong><p>Select files from your phone or memory card, choose a folder, or add a direct media URL. Local files stay on this device.</p></div> : <div className="tmp-track-list">{visibleTracks.map(track => <article key={track.id} className={activeId === track.id ? 'tmp-track active' : 'tmp-track'}><button type="button" className="tmp-track-play" aria-label={activeId === track.id && isPlaying ? 'Pause' : `Play ${track.title}`} onClick={() => chooseTrack(track)}>{activeId === track.id && isPlaying ? 'Ⅱ' : '▶'}</button><button type="button" className="tmp-track-copy" onClick={() => chooseTrack(track)}><strong>{track.title}</strong><span>{track.artist} · {track.album}</span><small>{track.source === 'device' ? 'ON DEVICE' : 'ONLINE SOURCE'}</small></button><button type="button" className={track.favorite ? 'tmp-favorite active' : 'tmp-favorite'} aria-label={track.favorite ? 'Remove favorite' : 'Add favorite'} aria-pressed={track.favorite} onClick={() => toggleFavorite(track.id)}>♡</button></article>)}</div>}
    </section>
    <aside className="tmp-player"><div className="tmp-player-art"><div className="tmp-art-orbit" /><div className="tmp-art-disc"><span>{activeTrack?.kind === 'video' ? '▶' : '♫'}</span></div><span className="tmp-art-label">TIKORA</span></div><div className="tmp-now-playing"><span className="tmp-eyebrow">NOW PLAYING</span><h2>{activeTrack?.title ?? 'Choose your first track'}</h2><p>{activeTrack ? `${activeTrack.artist} · ${activeTrack.album}` : 'Your music and videos, together.'}</p></div>
      {activeTrack?.kind === 'video' && <video ref={videoRef} className="tmp-video" src={activeTrack.url} controls playsInline onPlay={() => setIsPlaying(true)} onPause={() => setIsPlaying(false)} />}
      {activeTrack?.kind === 'audio' && <audio ref={audioRef} src={activeTrack.url} preload="metadata" controls onPlay={() => { setIsPlaying(true); if (audioRef.current) startVisualizer(audioRef.current) }} onPause={() => setIsPlaying(false)} />}
      {(!activeTrack || activeTrack.kind === 'audio') && <canvas ref={canvasRef} className="tmp-visualizer" width="520" height="92" aria-label="Live audio spectrum visualizer" />}
      {activeTrack?.kind === 'audio' && <div className="tmp-progress"><input aria-label="Playback position" type="range" min="0" max={Math.max(duration, 0.1)} step="0.1" value={Math.min(currentTime, duration || 0)} onChange={event => seek(Number(event.target.value))} /><div><span>{formatTime(currentTime)}</span><span>{formatTime(duration)}</span></div></div>}
      {activeTrack?.kind === 'audio' && <div className="tmp-controls"><button type="button" aria-pressed={shuffle} className={shuffle ? 'active' : ''} onClick={() => setShuffle(value => !value)}>⤨</button><button type="button" onClick={previousTrack} aria-label="Previous track">|◀</button><button type="button" className="tmp-main-play" onClick={() => void togglePlayback()} aria-label={isPlaying ? 'Pause' : 'Play'}>{isPlaying ? 'Ⅱ' : '▶'}</button><button type="button" onClick={nextTrack} aria-label="Next track">▶|</button><button type="button" aria-pressed={repeat} className={repeat ? 'active' : ''} onClick={() => setRepeat(value => !value)}>↻</button></div>}
      {activeTrack?.kind === 'audio' && <label className="tmp-volume">Volume <input type="range" min="0" max="1" step="0.01" value={volume} onChange={event => { setVolume(Number(event.target.value)); if (audioRef.current) audioRef.current.volume = Number(event.target.value) }} /></label>}
      <div className="tmp-playlist-tools"><select aria-label="Choose playlist" value={activePlaylist} onChange={event => setActivePlaylist(event.target.value)}><option value="">Choose playlist</option>{Object.keys(playlists).map(name => <option key={name} value={name}>{name}</option>)}</select><button type="button" disabled={!activePlaylist || !activeTrack} onClick={addToPlaylist}>Add current</button></div><div className="tmp-create-playlist"><input aria-label="New playlist name" value={playlistName} onChange={event => setPlaylistName(event.target.value)} placeholder="New playlist name" /><button type="button" onClick={createPlaylist}>Create</button></div>{activePlaylist && <p className="tmp-playlist-summary">{(playlists[activePlaylist] ?? []).length} saved item(s) in {activePlaylist}</p>}
    </aside></div>
    <p className="tmp-footnote">Playback support depends on the browser, operating system and installed codecs. Some formats (including certain MKV, FLAC, WMA and DRM-protected streams) require a native decoder integration. Media files are not uploaded to TIKORA.</p>
  </main>
}
