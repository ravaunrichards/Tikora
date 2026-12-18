import { useCallback, useEffect, useMemo, useState } from 'react'
import { TikoraIcon3D } from './TikoraIcon3D'

export type OfflineVideoCandidate = {
  id: string
  title: string
  url: string
}

type StoredVideo = {
  id: string
  title: string
  sourceUrl: string
  savedAt: string
  blob: Blob
}

type SavedVideo = StoredVideo & { playbackUrl: string }

const DATABASE_NAME = 'tikora-offline-media'
const DATABASE_VERSION = 1
const STORE_NAME = 'videos'
const MAX_VIDEO_BYTES = 250 * 1024 * 1024

function openOfflineDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Offline storage is not available in this browser or WebView.'))
      return
    }
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open offline storage.'))
    request.onblocked = () => reject(new Error('Offline storage is busy in another Tikora tab.'))
  })
}

async function listStoredVideos(): Promise<StoredVideo[]> {
  const database = await openOfflineDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readonly')
      const request = transaction.objectStore(STORE_NAME).getAll()
      request.onsuccess = () => resolve(request.result as StoredVideo[])
      request.onerror = () => reject(request.error ?? new Error('Could not read offline videos.'))
    })
  } finally {
    database.close()
  }
}

async function persistVideo(video: StoredVideo): Promise<void> {
  const database = await openOfflineDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).put(video)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not save this video.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('The offline save was cancelled.'))
    })
  } finally {
    database.close()
  }
}

async function removeStoredVideo(id: string): Promise<void> {
  const database = await openOfflineDatabase()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, 'readwrite')
      transaction.objectStore(STORE_NAME).delete(id)
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error ?? new Error('Could not remove this video.'))
      transaction.onabort = () => reject(transaction.error ?? new Error('The removal was cancelled.'))
    })
  } finally {
    database.close()
  }
}

export default function OfflineVideos({
  candidates,
  onNotify,
}: {
  candidates: OfflineVideoCandidate[]
  onNotify: (message: string) => void
}) {
  const [savedVideos, setSavedVideos] = useState<SavedVideo[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const records = await listStoredVideos()
      setSavedVideos(records
        .sort((a, b) => b.savedAt.localeCompare(a.savedAt))
        .map((record) => ({ ...record, playbackUrl: URL.createObjectURL(record.blob) })))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Offline storage could not be opened.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => () => {
    savedVideos.forEach((video) => URL.revokeObjectURL(video.playbackUrl))
  }, [savedVideos])

  const savedIds = useMemo(() => new Set(savedVideos.map((video) => video.id)), [savedVideos])
  const availableVideos = useMemo(() => candidates.filter((video) => /^https?:\/\//i.test(video.url) && !savedIds.has(video.id)), [candidates, savedIds])

  async function saveVideo(video: OfflineVideoCandidate) {
    setBusyId(video.id)
    setError('')
    try {
      const response = await fetch(video.url)
      if (!response.ok) throw new Error('Tikora could not download this video. Check your connection and try again.')
      const blob = await response.blob()
      if (!blob.size) throw new Error('The downloaded video was empty.')
      if (blob.size > MAX_VIDEO_BYTES) throw new Error('This video is larger than the 250 MB offline-save limit.')
      const type = blob.type || response.headers.get('content-type') || 'video/mp4'
      await persistVideo({ id: video.id, title: video.title, sourceUrl: video.url, savedAt: new Date().toISOString(), blob: new Blob([blob], { type }) })
      await refresh()
      onNotify('Video saved for offline viewing on this device.')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not save this video offline.'
      setError(message)
      onNotify(message)
    } finally {
      setBusyId('')
    }
  }

  async function deleteVideo(video: SavedVideo) {
    setBusyId(video.id)
    try {
      await removeStoredVideo(video.id)
      await refresh()
      onNotify('Offline video removed from this device.')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not remove this offline video.'
      setError(message)
      onNotify(message)
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><div className="eyebrow">PERSONAL TOOLS</div><h1>Offline Videos</h1><p>Save Tikora videos on this device and watch them without an internet connection.</p></div>
      </div>
      <section className="panel-card offline-library-summary">
        <div><strong>{savedVideos.length}</strong><span>Saved on this device</span></div>
        <p>Offline copies stay in this browser or app installation. They are not uploaded to your Tikora account and may be removed when app storage is cleared.</p>
      </section>
      {error && <div className="account-tool-warning" role="alert">{error}</div>}
      <section className="panel-card">
        <div className="section-heading-row compact"><div><div className="eyebrow">YOUR LIBRARY</div><h2>Saved videos</h2></div><span className="period-chip">{savedVideos.length} saved</span></div>
        {loading ? <div className="studio-empty">Loading offline library…</div> : savedVideos.length ? (
          <div className="offline-video-grid">
            {savedVideos.map((video) => <article className="offline-video-card" key={video.id}>
              <video src={video.playbackUrl} controls playsInline preload="metadata" />
              <div><strong>{video.title}</strong><small>Saved {new Date(video.savedAt).toLocaleString()}</small></div>
              <button className="button button-outline" disabled={busyId === video.id} onClick={() => void deleteVideo(video)}>{busyId === video.id ? 'Working…' : 'Remove'}</button>
            </article>)}
          </div>
        ) : <div className="studio-empty">No offline videos yet. Choose an available video below to save your first one.</div>}
      </section>
      <section className="panel-card">
        <div className="section-heading-row compact"><div><div className="eyebrow">AVAILABLE FROM YOUR POSTS</div><h2>Save a video</h2></div><span className="period-chip">{availableVideos.length} available</span></div>
        {availableVideos.length ? <div className="offline-candidate-list">
          {availableVideos.map((video) => <div className="offline-candidate-row" key={video.id}>
            <span className="offline-candidate-icon"><TikoraIcon3D name="video" size={22} /></span><div><strong>{video.title || 'Tikora video'}</strong><small>Download a device-only copy for offline playback.</small></div>
            <button className="button button-primary" disabled={Boolean(busyId)} onClick={() => void saveVideo(video)}>{busyId === video.id ? 'Saving…' : 'Save offline'}</button>
          </div>)}
        </div> : <div className="studio-empty">No downloadable video posts are available. Videos must have a public HTTPS media URL and allow browser downloads.</div>}
      </section>
      <p className="studio-note">Some video hosts block downloads or require signed-in access. Tikora keeps the original post unchanged and only stores a copy after the download succeeds.</p>
    </div>
  )
}
