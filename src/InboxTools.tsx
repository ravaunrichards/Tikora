import { useEffect, useState } from 'react'
import { TikoraIcon3D } from './TikoraIcon3D'
import { playPreferredAudio } from './lib/audio-assets'

export type InboxPreferences = {
  mutedMessages: boolean
  mutedCalls: boolean
  pinned: boolean
  bubbleStyle: 'classic' | 'compact' | 'rounded'
  alertTone: 'default' | 'soft' | 'chime' | 'off'
}

export const defaultInboxPreferences: InboxPreferences = {
  mutedMessages: false,
  mutedCalls: false,
  pinned: false,
  bubbleStyle: 'classic',
  alertTone: 'default',
}

const emotes = ['😀', '😂', '🥹', '😍', '🥰', '😘', '😎', '🤔', '😭', '😅', '🙌', '👏', '❤️', '🧡', '💛', '💚', '💙', '💜', '💯', '🔥', '✨', '🎉', '🌹', '🇯🇲']

function playFallbackInboxAlertTone(tone: Exclude<InboxPreferences['alertTone'], 'off'>) {
  const AudioContextConstructor = window.AudioContext
  if (!AudioContextConstructor) return
  const context = new AudioContextConstructor()
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const frequency = tone === 'soft' ? 520 : tone === 'chime' ? 1046 : 740
  oscillator.type = tone === 'chime' ? 'sine' : 'triangle'
  oscillator.frequency.value = frequency
  gain.gain.setValueAtTime(0.0001, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.18)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start()
  oscillator.stop(context.currentTime + 0.2)
  oscillator.onended = () => { void context.close() }
}

export function playInboxAlertTone(tone: InboxPreferences['alertTone']) {
  if (tone === 'off') return
  void playPreferredAudio('messages').then((played) => {
    if (!played) playFallbackInboxAlertTone(tone)
  }).catch(() => playFallbackInboxAlertTone(tone))
}

export default function InboxTools({
  preferences,
  onChange,
  onInsertEmote,
  onOpenCommunityGifts,
  onReport,
}: {
  preferences: InboxPreferences
  onChange: (next: InboxPreferences) => void
  onInsertEmote: (emote: string) => void
  onOpenCommunityGifts: () => void
  onReport: (reason: string, details: string) => Promise<void>
}) {
  const [emotesOpen, setEmotesOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('Spam or unwanted messages')
  const [reportDetails, setReportDetails] = useState('')
  const [reportBusy, setReportBusy] = useState(false)
  const [reportError, setReportError] = useState('')

  useEffect(() => {
    setEmotesOpen(false)
    setReportOpen(false)
    setReportError('')
  }, [preferences.pinned])

  async function submitReport() {
    setReportBusy(true)
    setReportError('')
    try {
      await onReport(reportReason, reportDetails.trim())
      setReportOpen(false)
      setReportDetails('')
    } catch (error) {
      setReportError(error instanceof Error ? error.message : 'The report could not be submitted.')
    } finally {
      setReportBusy(false)
    }
  }

  return (
    <div className="inbox-tools">
      <div className="inbox-tools-actions">
        <button type="button" className={preferences.pinned ? 'inbox-tool active' : 'inbox-tool'} aria-pressed={preferences.pinned} onClick={() => onChange({ ...preferences, pinned: !preferences.pinned })}><><TikoraIcon3D name="pin" size={16} /> {preferences.pinned ? 'Pinned' : 'Pin to top'}</></button>
        <button type="button" className={preferences.mutedMessages ? 'inbox-tool active' : 'inbox-tool'} aria-pressed={preferences.mutedMessages} onClick={() => onChange({ ...preferences, mutedMessages: !preferences.mutedMessages })}><><TikoraIcon3D name={preferences.mutedMessages ? 'mute' : 'notifications'} size={16} /> {preferences.mutedMessages ? 'Messages muted' : 'Mute messages'}</></button>
        <button type="button" className={preferences.mutedCalls ? 'inbox-tool active' : 'inbox-tool'} aria-pressed={preferences.mutedCalls} onClick={() => onChange({ ...preferences, mutedCalls: !preferences.mutedCalls })}><><TikoraIcon3D name={preferences.mutedCalls ? 'mute' : 'phone'} size={16} /> {preferences.mutedCalls ? 'Calls muted' : 'Mute calls'}</></button>
        <button type="button" className="inbox-tool" onClick={() => setEmotesOpen((value) => !value)} aria-expanded={emotesOpen}><TikoraIcon3D name="emoji" size={16} /> Emotes</button>
        <button type="button" className="inbox-tool" onClick={onOpenCommunityGifts}><TikoraIcon3D name="gift" size={18} /> Community gifts</button>
        <button type="button" className="inbox-tool report" onClick={() => setReportOpen(true)}><TikoraIcon3D name="flag" size={18} /> Report</button>
      </div>
      <div className="inbox-tool-settings">
        <label>Chat bubble
          <select value={preferences.bubbleStyle} onChange={(event) => onChange({ ...preferences, bubbleStyle: event.target.value as InboxPreferences['bubbleStyle'] })}>
            <option value="classic">Classic</option><option value="compact">Compact</option><option value="rounded">Rounded</option>
          </select>
        </label>
        <label>Alert tone
          <select value={preferences.alertTone} onChange={(event) => onChange({ ...preferences, alertTone: event.target.value as InboxPreferences['alertTone'] })}>
            <option value="default">Default</option><option value="soft">Soft</option><option value="chime">Chime</option><option value="off">Off</option>
          </select>
        </label>
        <button type="button" className="inbox-tool-preview" disabled={preferences.alertTone === 'off'} onClick={() => playInboxAlertTone(preferences.alertTone)}>Preview tone</button>
      </div>
      {emotesOpen && <div className="inbox-emote-picker" aria-label="Choose an emote">
        {emotes.map((emote) => <button type="button" key={emote} onClick={() => { onInsertEmote(emote); setEmotesOpen(false) }}>{emote}</button>)}
      </div>}
      {reportOpen && <div className="inbox-report-panel" role="dialog" aria-modal="true" aria-label="Report this account">
        <div className="section-heading-row compact"><div><div className="eyebrow">SAFETY</div><h3>Report this account</h3></div><button type="button" className="icon-button" onClick={() => setReportOpen(false)} aria-label="Close report">×</button></div>
        <label>Reason
          <select value={reportReason} onChange={(event) => setReportReason(event.target.value)}>
            <option>Spam or unwanted messages</option><option>Harassment or bullying</option><option>Hate or abusive content</option><option>Impersonation</option><option>Scam or fraud</option><option>Other safety concern</option>
          </select>
        </label>
        <label>Additional details (optional)
          <textarea value={reportDetails} onChange={(event) => setReportDetails(event.target.value)} maxLength={2000} placeholder="Tell us what happened..." />
        </label>
        {reportError && <p className="inbox-report-error" role="alert">{reportError}</p>}
        <div className="inbox-report-actions"><button type="button" className="button button-soft" onClick={() => setReportOpen(false)}>Cancel</button><button type="button" className="button button-primary" disabled={reportBusy} onClick={() => void submitReport()}>{reportBusy ? 'Submitting…' : 'Submit report'}</button></div>
      </div>}
    </div>
  )
}
