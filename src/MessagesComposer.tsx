import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'

type Props = {
  draft: string
  onDraftChange: (value: string) => void
  onSendText: (body: string) => Promise<void>
  onSendAttachment: (file: File) => Promise<void>
  disabled?: boolean
}

const emojiSet = ['😀', '😂', '🥹', '😍', '🥰', '😎', '🤔', '😭', '🙌', '👏', '❤️', '🔥', '✨', '🎉', '🌹', '🇯🇲']
const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024

export default function MessagesComposer({ draft, onDraftChange, onSendText, onSendAttachment, disabled = false }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => {
    const recorder = recorderRef.current
    if (recorder?.state === 'recording') {
      recorder.ondataavailable = null
      recorder.onstop = null
      recorder.stop()
    }
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  async function sendText() {
    const body = draft.trim()
    if (!body || disabled || busy) return
    setBusy(true)
    setError('')
    try {
      await onSendText(body)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Message could not be sent. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function sendFile(file: File) {
    if (disabled || busy) return
    if (!file.size) { setError('This attachment is empty.'); return }
    if (file.size > MAX_ATTACHMENT_BYTES) { setError('Attachments must be 25 MB or smaller.'); return }
    const allowed = /^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm)|audio\/(mpeg|mp3|mp4|x-m4a|m4a|aac|x-aac|wav|x-wav|wave|ogg|webm))$/i
    if (!allowed.test(file.type)) {
      setError('Choose a supported image, video or audio file.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await onSendAttachment(file)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Attachment could not be sent. Please try again.')
    } finally {
      setBusy(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function toggleVoiceRecording() {
    if (disabled || busy) return
    if (recording && recorderRef.current?.state === 'recording') {
      recorderRef.current.stop()
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Voice recording is not supported by this browser or device.')
      return
    }
    setError('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      const chunks: BlobPart[] = []
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => {
        setRecording(false)
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        recorderRef.current = null
        const mimeType = (recorder.mimeType || 'audio/webm').split(';')[0]
        const blob = new Blob(chunks, { type: mimeType })
        if (!blob.size) { setError('No voice audio was captured. Please try again.'); return }
        const extension = ({ 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/webm': 'webm' } as Record<string, string>)[mimeType] || 'webm'
        const file = new File([blob], 'voice-message-' + Date.now() + '.' + extension, { type: mimeType || 'audio/webm' })
        void sendFile(file)
      }
      recorder.start()
      setRecording(true)
    } catch (cause) {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      setRecording(false)
      setError(cause instanceof Error ? cause.message : 'Microphone access was not granted.')
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendText()
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendText()
  }

  return (
    <div className="messages-composer-wrap">
      {emojiOpen && <div className="messages-emoji-panel" aria-label="Choose an emoji">
        {emojiSet.map((emoji) => <button key={emoji} type="button" disabled={disabled || busy} onClick={() => { onDraftChange(draft + emoji); setEmojiOpen(false) }}>{emoji}</button>)}
      </div>}
      {recording && <div className="messages-recording-status" role="status"><span /> Recording voice message · Select Stop when finished</div>}
      {error && <p className="messages-composer-error" role="alert">{error}</p>}
      <form className="messages-composer" onSubmit={handleSubmit}>
        <input
          ref={fileInputRef}
          className="messages-file-input"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/m4a,audio/aac,audio/x-aac,audio/wav,audio/x-wav,audio/wave,audio/ogg,audio/webm"
          onChange={(event) => { const file = event.target.files?.[0]; if (file) void sendFile(file) }}
          tabIndex={-1}
          aria-hidden="true"
        />
        <button className="messages-composer-tool" type="button" aria-label="Attach photo, video or audio" title="Attach media" disabled={disabled || busy || recording} onClick={() => fileInputRef.current?.click()}>＋</button>
        <button className="messages-composer-tool" type="button" aria-label="Choose emoji" aria-expanded={emojiOpen} title="Emoji" disabled={disabled || busy || recording} onClick={() => setEmojiOpen((value) => !value)}>☺</button>
        <textarea
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={10000}
          rows={1}
          placeholder={recording ? 'Recording voice message…' : 'Write a message…'}
          aria-label="Write a message"
          disabled={disabled || busy || recording}
        />
        <button className={recording ? 'messages-composer-tool recording' : 'messages-composer-tool'} type="button" aria-label={recording ? 'Stop voice recording' : 'Record voice message'} title={recording ? 'Stop recording' : 'Voice message'} disabled={disabled || busy} onClick={() => void toggleVoiceRecording()}>{recording ? '■' : '🎙'}</button>
        <button className="messages-send-button" type="submit" aria-label="Send message" disabled={disabled || busy || recording || !draft.trim()}>{busy ? '…' : '➤'}</button>
      </form>
      <div className="messages-composer-hint">Enter to send · Shift + Enter for a new line · Media up to 25 MB</div>
    </div>
  )
}
