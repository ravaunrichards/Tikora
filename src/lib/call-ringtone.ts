let context: AudioContext | null = null
let activeOscillators: OscillatorNode[] = []
let activeGainNodes: GainNode[] = []
let cadenceTimer: number | null = null
let sequence = 0

function getContext() {
  if (typeof window === 'undefined') return null
  const Constructor = window.AudioContext
  if (!Constructor) return null
  context ??= new Constructor()
  return context
}

export async function unlockTikoraCallAudio() {
  const audio = getContext()
  if (!audio) return false
  try {
    if (audio.state !== 'running') await audio.resume()
    return audio.state === 'running'
  } catch {
    return false
  }
}

export function stopTikoraCallRingtone() {
  sequence += 1
  if (cadenceTimer !== null && typeof window !== 'undefined') window.clearInterval(cadenceTimer)
  cadenceTimer = null
  const audio = context
  if (audio) {
    for (const gain of activeGainNodes) {
      try {
        gain.gain.setTargetAtTime(0, audio.currentTime, 0.025)
      } catch { /* The context may already be closing. */ }
    }
    for (const oscillator of activeOscillators) {
      try { oscillator.stop() } catch { /* An oscillator can only be stopped once. */ }
    }
  }
  activeOscillators = []
  activeGainNodes = []
}

export function startTikoraCallRingtone(kind: 'incoming' | 'outgoing') {
  stopTikoraCallRingtone()
  const currentSequence = sequence
  void (async () => {
    const ready = await unlockTikoraCallAudio()
    if (!ready || currentSequence !== sequence) return
    const audio = getContext()
    if (!audio) return
    const frequencies = kind === 'incoming' ? [480, 620] : [440]
    for (const frequency of frequencies) {
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      gain.gain.value = 0
      oscillator.connect(gain)
      gain.connect(audio.destination)
      oscillator.start()
      activeOscillators.push(oscillator)
      activeGainNodes.push(gain)
    }
    let tick = 0
    const cadence = kind === 'incoming'
      ? [0, 1, 2, 3, 8, 9, 10, 11]
      : [0, 1, 2, 3]
    const update = () => {
      if (currentSequence !== sequence || !context) return
      const audible = cadence.includes(tick % 16)
      const now = audio.currentTime
      for (const gain of activeGainNodes) {
        gain.gain.cancelScheduledValues(now)
        gain.gain.setTargetAtTime(audible ? 0.075 : 0, now, 0.025)
      }
      tick += 1
    }
    update()
    cadenceTimer = window.setInterval(update, 250)
  })()
}
