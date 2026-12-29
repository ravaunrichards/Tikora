import { useEffect, useRef, useState } from 'react'

type Props = {
  sourceFile: File | null
  musicFile?: File | null
  onExport: (file: File) => void
  onNotice: (message: string) => void
}

type Look = 'normal' | 'warm' | 'mono' | 'vivid' | 'soft'
type Frame = 'original' | 'portrait' | 'square' | 'landscape'
type Template = 'custom' | 'creator' | 'cinematic' | 'story' | 'mono'
type Transition = 'none' | 'zoom' | 'slide' | 'wipe'

const LOOKS: Record<Look, string> = {
  normal: 'none',
  warm: 'sepia(0.22) saturate(1.2) contrast(1.04)',
  mono: 'grayscale(1) contrast(1.08)',
  vivid: 'saturate(1.45) contrast(1.08)',
  soft: 'brightness(1.06) saturate(.82)',
}
const FRAMES: Record<Frame, number> = { original: 0, portrait: 9 / 16, square: 1, landscape: 16 / 9 }

function waitForSeek(video: HTMLVideoElement) {
  if (Math.abs(video.currentTime - Number(video.dataset.seekTarget ?? video.currentTime)) < 0.02) return Promise.resolve()
  return new Promise<void>((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('Video seek timed out.')), 8000)
    const done = () => { window.clearTimeout(timeout); video.removeEventListener('seeked', done); resolve() }
    video.addEventListener('seeked', done, { once: true })
  })
}

export default function MediaVideoEditor({ sourceFile, musicFile, onExport, onNotice }: Props) {
  const [sourceUrl, setSourceUrl] = useState('')
  const [musicUrl, setMusicUrl] = useState('')
  const [trimStart, setTrimStart] = useState(0)
  const [trimEnd, setTrimEnd] = useState(0)
  const [look, setLook] = useState<Look>('normal')
  const [frame, setFrame] = useState<Frame>('original')
  const [fade, setFade] = useState(true)
  const [transition, setTransition] = useState<Transition>('none')
  const [overlay, setOverlay] = useState('')
  const [template, setTemplate] = useState<Template>('custom')
  const [voiceoverBlob, setVoiceoverBlob] = useState<Blob | null>(null)
  const [voiceoverUrl, setVoiceoverUrl] = useState('')
  const [voiceoverRecording, setVoiceoverRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [recording, setRecording] = useState(false)
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const [cameraSeconds, setCameraSeconds] = useState(0)
  const videoRef = useRef<HTMLVideoElement>(null)
  const cameraRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const cameraRecorderRef = useRef<MediaRecorder | null>(null)
  const cameraChunksRef = useRef<Blob[]>([])
  const voiceoverRecorderRef = useRef<MediaRecorder | null>(null)
  const voiceoverChunksRef = useRef<Blob[]>([])
  const voiceoverStreamRef = useRef<MediaStream | null>(null)
  const animationRef = useRef<number | null>(null)
  const stopTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!sourceFile) { setSourceUrl(''); return }
    const url = URL.createObjectURL(sourceFile)
    setSourceUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [sourceFile])

  useEffect(() => {
    if (!musicFile) { setMusicUrl(''); return }
    const url = URL.createObjectURL(musicFile)
    setMusicUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [musicFile])

  useEffect(() => {
    if (!voiceoverBlob) { setVoiceoverUrl(''); return }
    const url = URL.createObjectURL(voiceoverBlob)
    setVoiceoverUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [voiceoverBlob])

  useEffect(() => {
    if (cameraRef.current && cameraStream) {
      cameraRef.current.srcObject = cameraStream
      void cameraRef.current.play().catch(() => undefined)
    }
  }, [cameraStream])

  useEffect(() => () => {
    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current)
    if (stopTimerRef.current !== null) window.clearTimeout(stopTimerRef.current)
    cameraStream?.getTracks().forEach((track) => track.stop())
    voiceoverStreamRef.current?.getTracks().forEach((track) => track.stop())
  }, [cameraStream])

  async function startCameraRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotice('Camera recording is not supported by this browser or WebView.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true })
      setCameraStream(stream)
      cameraChunksRef.current = []
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4']
        .find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      cameraRecorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size) cameraChunksRef.current.push(event.data) }
      recorder.onerror = () => onNotice('Camera recording failed. Check camera and microphone permissions.')
      recorder.onstop = () => {
        const blob = new Blob(cameraChunksRef.current, { type: recorder.mimeType || 'video/webm' })
        if (blob.size) onExport(new File([blob], 'tikora-camera-' + Date.now() + (blob.type.includes('mp4') ? '.mp4' : '.webm'), { type: blob.type }))
        stream.getTracks().forEach((track) => track.stop())
        setCameraStream(null)
        setRecording(false)
        setCameraSeconds(0)
      }
      recorder.start(250)
      setRecording(true)
      const started = Date.now()
      const tick = () => {
        const elapsed = Math.floor((Date.now() - started) / 1000)
        setCameraSeconds(elapsed)
        if (elapsed >= 60 && recorder.state === 'recording') recorder.stop()
        else if (recorder.state === 'recording') stopTimerRef.current = window.setTimeout(tick, 250)
      }
      tick()
    } catch (error) {
      onNotice('Could not access the camera or microphone: ' + (error instanceof Error ? error.message : 'permission denied'))
      cameraStream?.getTracks().forEach((track) => track.stop())
      setCameraStream(null)
    }
  }

  async function startVoiceoverRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotice('Voiceover recording is not supported by this browser or WebView.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      voiceoverStreamRef.current = stream
      voiceoverChunksRef.current = []
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      voiceoverRecorderRef.current = recorder
      recorder.ondataavailable = (event) => { if (event.data.size) voiceoverChunksRef.current.push(event.data) }
      recorder.onerror = () => onNotice('Voiceover recording failed. Check microphone permissions.')
      recorder.onstop = () => {
        const blob = new Blob(voiceoverChunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        if (blob.size) setVoiceoverBlob(blob)
        stream.getTracks().forEach((track) => track.stop())
        voiceoverStreamRef.current = null
        setVoiceoverRecording(false)
      }
      recorder.start(250)
      setVoiceoverRecording(true)
    } catch (error) {
      onNotice('Could not access the microphone: ' + (error instanceof Error ? error.message : 'permission denied'))
      streamCleanup()
    }
  }

  function streamCleanup() {
    voiceoverStreamRef.current?.getTracks().forEach((track) => track.stop())
    voiceoverStreamRef.current = null
    setVoiceoverRecording(false)
  }

  function stopVoiceoverRecording() {
    if (voiceoverRecorderRef.current?.state === 'recording') voiceoverRecorderRef.current.stop()
  }

  function applyTemplate(value: Template) {
    setTemplate(value)
    const presets: Record<Exclude<Template, 'custom'>, { look: Look; frame: Frame; fade: boolean; transition: Transition }> = {
      creator: { look: 'vivid', frame: 'original', fade: true, transition: 'zoom' },
      cinematic: { look: 'warm', frame: 'landscape', fade: true, transition: 'slide' },
      story: { look: 'soft', frame: 'portrait', fade: true, transition: 'wipe' },
      mono: { look: 'mono', frame: 'square', fade: false, transition: 'none' },
    }
    if (value !== 'custom') {
      setLook(presets[value].look)
      setFrame(presets[value].frame)
      setFade(presets[value].fade)
      setTransition(presets[value].transition)
    }
  }

  function stopCameraRecording() {
    if (stopTimerRef.current !== null) window.clearTimeout(stopTimerRef.current)
    if (cameraRecorderRef.current?.state === 'recording') cameraRecorderRef.current.stop()
  }

  async function exportEditedVideo() {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || !sourceFile || busy) return
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      onNotice('Video export is not supported by this browser. Use a recent Chrome-based browser or Android WebView.')
      return
    }
    const duration = video.duration
    const from = Math.max(0, Math.min(trimStart, duration - 0.25))
    const to = Math.max(from + 0.25, Math.min(trimEnd || duration, duration))
    if (!Number.isFinite(duration) || to - from < 0.25) {
      onNotice('Choose a valid video trim range.')
      return
    }
    setBusy(true)
    let outputStream: MediaStream | null = null
    let sourceStream: MediaStream | null = null
    let audioContext: AudioContext | null = null
    let voiceoverAudio: HTMLAudioElement | null = null
    let musicAudio: HTMLAudioElement | null = null
    try {
      const ratio = FRAMES[frame] || video.videoWidth / video.videoHeight
      const maxDimension = 1080
      const width = ratio >= 1 ? maxDimension : Math.round(maxDimension * ratio)
      const height = ratio >= 1 ? Math.round(maxDimension / ratio) : maxDimension
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas rendering is unavailable.')
      if (video.readyState < HTMLMediaElement.HAVE_METADATA) throw new Error('Wait for the video preview to load.')
      const capture = (video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream })
      const captureSource = capture.captureStream ?? capture.mozCaptureStream
      if (captureSource) sourceStream = captureSource.call(video)
      outputStream = canvas.captureStream(30)
      const sourceAudioTracks = sourceStream?.getAudioTracks() ?? []
      if (sourceAudioTracks.length || voiceoverUrl || musicUrl) {
        audioContext = new AudioContext()
        const audioDestination = audioContext.createMediaStreamDestination()
        if (sourceAudioTracks.length) audioContext.createMediaStreamSource(new MediaStream(sourceAudioTracks)).connect(audioDestination)
        if (voiceoverUrl) {
          voiceoverAudio = new Audio(voiceoverUrl)
          voiceoverAudio.preload = 'auto'
          audioContext.createMediaElementSource(voiceoverAudio).connect(audioDestination)
        }
        if (musicUrl) {
          musicAudio = new Audio(musicUrl)
          musicAudio.preload = 'auto'
          audioContext.createMediaElementSource(musicAudio).connect(audioDestination)
        }
        await audioContext.resume()
        audioDestination.stream.getAudioTracks().forEach((track) => outputStream?.addTrack(track))
      }
      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4']
        .find((type) => MediaRecorder.isTypeSupported(type))
      if (!mimeType) throw new Error('This browser does not provide a supported WebM encoder.')
      const recorder = new MediaRecorder(outputStream, { mimeType, videoBitsPerSecond: 5000000 })
      recorderRef.current = recorder
      const chunks: Blob[] = []
      const draw = () => {
        if (!context || !video.videoWidth || !video.videoHeight) return
        const sourceRatio = video.videoWidth / video.videoHeight
        const targetRatio = width / height
        let sx = 0, sy = 0, sw = video.videoWidth, sh = video.videoHeight
        if (sourceRatio > targetRatio) { sw = video.videoHeight * targetRatio; sx = (video.videoWidth - sw) / 2 }
        else { sh = video.videoWidth / targetRatio; sy = (video.videoHeight - sh) / 2 }
        const elapsed = video.currentTime - from
        const fadeIn = Math.min(1, Math.max(0, elapsed / 0.45))
        const fadeOut = Math.min(1, Math.max(0, (to - video.currentTime) / 0.45))
        const transitionProgress = Math.min(fadeIn, fadeOut)
        const fadeOpacity = fade ? transitionProgress : 1
        context.save()
        context.clearRect(0, 0, width, height)
        context.filter = LOOKS[look]
        context.globalAlpha = fadeOpacity
        let destinationX = 0
        let destinationY = 0
        let destinationWidth = width
        let destinationHeight = height
        if (transition === 'zoom') {
          const scale = 1 + 0.12 * (1 - transitionProgress)
          destinationWidth = width * scale
          destinationHeight = height * scale
          destinationX = (width - destinationWidth) / 2
          destinationY = (height - destinationHeight) / 2
        } else if (transition === 'slide') {
          destinationX = width * 0.12 * (fadeOut - fadeIn)
        } else if (transition === 'wipe') {
          const revealWidth = Math.max(1, width * transitionProgress)
          context.beginPath()
          context.rect((width - revealWidth) / 2, 0, revealWidth, height)
          context.clip()
        }
        context.drawImage(video, sx, sy, sw, sh, destinationX, destinationY, destinationWidth, destinationHeight)
        context.filter = 'none'
        if (overlay.trim()) {
          context.globalAlpha = Math.min(fadeIn, fadeOut)
          context.font = 'bold ' + Math.max(22, Math.round(width / 22)) + 'px sans-serif'
          context.textAlign = 'center'
          context.lineWidth = Math.max(3, width / 180)
          context.strokeStyle = 'rgba(0,0,0,.75)'
          context.fillStyle = '#fff'
          context.strokeText(overlay.slice(0, 120), width / 2, height - Math.max(36, height * .07), width - 48)
          context.fillText(overlay.slice(0, 120), width / 2, height - Math.max(36, height * .07), width - 48)
        }
        context.restore()
        if (video.currentTime < to) animationRef.current = requestAnimationFrame(draw)
      }
      await new Promise<void>((resolve, reject) => {
        recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
        recorder.onerror = () => reject(new Error('Video encoding failed.'))
        recorder.onstop = () => resolve()
        video.pause()
        video.dataset.seekTarget = String(from)
        video.currentTime = from
        void waitForSeek(video).then(() => {
          recorder.start(500)
          return video.play().then(async () => { if (voiceoverAudio) await voiceoverAudio.play(); if (musicAudio) await musicAudio.play(); animationRef.current = requestAnimationFrame(draw) })
        }).catch(reject)
        video.ontimeupdate = () => {
          if (video.currentTime >= to && recorder.state === 'recording') {
            video.pause()
            recorder.stop()
          }
        }
        video.onended = () => { if (recorder.state === 'recording') recorder.stop() }
      })
      video.ontimeupdate = null
      video.onended = null
      if (animationRef.current !== null) cancelAnimationFrame(animationRef.current)
      const blob = new Blob(chunks, { type: recorder.mimeType })
      if (!blob.size) throw new Error('The video editor produced an empty file.')
      const output = new File([blob], sourceFile.name.replace(/\.[^.]+$/, '') + '-edited.' + (blob.type.includes('mp4') ? 'mp4' : 'webm'), { type: blob.type })
      onExport(output)
      onNotice('Edited video exported and selected for publishing. Review it before publishing.')
    } catch (error) {
      onNotice('Video export failed: ' + (error instanceof Error ? error.message : 'Try another browser or shorter clip.'))
    } finally {
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
      outputStream?.getTracks().forEach((track) => track.stop())
      sourceStream?.getTracks().forEach((track) => track.stop())
      if (voiceoverAudio) { voiceoverAudio.pause(); voiceoverAudio.currentTime = 0 }
      if (musicAudio) { musicAudio.pause(); musicAudio.currentTime = 0 }
      if (audioContext && audioContext.state !== 'closed') await audioContext.close()
      setBusy(false)
    }
  }

  return (
    <section className="media-video-editor" aria-label="Video editor">
      <div className="section-heading-row compact"><div><div className="eyebrow">VIDEO TOOLS</div><h3>Record and edit your video</h3></div></div>
      <div className="media-video-editor-camera">
        <video ref={cameraRef} muted playsInline autoPlay aria-label="Camera recording preview" />
        <div><strong>{recording ? 'Recording · ' + cameraSeconds + 's / 60s' : 'Record a new clip'}</strong><button type="button" className="button button-outline" disabled={busy} onClick={() => recording ? stopCameraRecording() : void startCameraRecording()}>{recording ? 'Stop recording' : 'Open camera'}</button></div>
      </div>
      {sourceUrl && <div className="media-video-editor-workspace">
        <video ref={videoRef} src={sourceUrl} controls playsInline preload="metadata" onLoadedMetadata={(event) => { const duration = event.currentTarget.duration; setTrimStart(0); setTrimEnd(duration) }} />
        <div className="media-video-editor-controls">
          <label>Editing template <select value={template} onChange={(event) => applyTemplate(event.target.value as Template)}><option value="custom">Custom</option><option value="creator">Creator</option><option value="cinematic">Cinematic</option><option value="story">Story / Portrait</option><option value="mono">Monochrome</option></select></label>
          <label>Trim start <input type="range" min={0} max={Math.max(0, (videoRef.current?.duration || 1) - 0.25)} step={0.1} value={trimStart} onChange={(event) => setTrimStart(Math.min(Number(event.target.value), Math.max(0, trimEnd - 0.25)))} /> <output>{trimStart.toFixed(1)}s</output></label>
          <label>Trim end <input type="range" min={Math.min(trimStart + 0.25, videoRef.current?.duration || 1)} max={videoRef.current?.duration || 1} step={0.1} value={Math.max(trimStart + 0.25, trimEnd)} onChange={(event) => setTrimEnd(Number(event.target.value))} /> <output>{trimEnd.toFixed(1)}s</output></label>
          <label>Crop / aspect ratio <select value={frame} onChange={(event) => setFrame(event.target.value as Frame)}><option value="original">Original</option><option value="portrait">Portrait 9:16</option><option value="square">Square 1:1</option><option value="landscape">Landscape 16:9</option></select></label>
          <label>Filter / look <select value={look} onChange={(event) => { setLook(event.target.value as Look); setTemplate('custom') }}><option value="normal">Original</option><option value="warm">Warm</option><option value="mono">Black & white</option><option value="vivid">Vivid</option><option value="soft">Soft</option></select></label>
          <label>Clip transition <select value={transition} onChange={(event) => { setTransition(event.target.value as Transition); setTemplate('custom') }}><option value="none">None</option><option value="zoom">Zoom in / out</option><option value="slide">Slide through</option><option value="wipe">Center wipe</option></select></label>
          <label>On-video caption <input value={overlay} maxLength={120} onChange={(event) => setOverlay(event.target.value)} placeholder="Optional text overlay" /></label>
          <label className="media-video-editor-check"><input type="checkbox" checked={fade} onChange={(event) => { setFade(event.target.checked); setTemplate('custom') }} /> Fade in / fade out transitions</label>
        </div>
        <div className="media-video-editor-voiceover"><strong>Voiceover track</strong><span>{voiceoverBlob ? 'Voiceover recorded and ready to mix' : 'Record narration to mix with the original video audio'}</span><div><button type="button" className="button button-outline" disabled={busy || voiceoverRecording} onClick={() => void startVoiceoverRecording()}>Record voiceover</button><button type="button" className="button button-outline" disabled={!voiceoverRecording} onClick={stopVoiceoverRecording}>Stop voiceover</button>{voiceoverBlob && <button type="button" className="button button-outline" disabled={busy} onClick={() => setVoiceoverBlob(null)}>Remove voiceover</button>}</div>{voiceoverUrl && <audio src={voiceoverUrl} controls preload="metadata" />}</div>
        <button type="button" className="button button-primary" disabled={busy || voiceoverRecording} onClick={() => void exportEditedVideo()}>{busy ? 'Rendering edited video…' : 'Render edited video with audio'}</button>
        <canvas ref={canvasRef} className="media-video-editor-canvas" aria-hidden="true" />
        <small>Export runs in real time in this device’s browser and creates a WebM or MP4 file. Original audio and a recorded voiceover are mixed when supported. Keep this screen open until rendering finishes.</small>
      </div>}
    </section>
  )
}
