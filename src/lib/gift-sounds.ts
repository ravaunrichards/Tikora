import { playPreferredAudio } from './audio-assets'

let sharedAudioContext: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null
  try {
    sharedAudioContext ??= new window.AudioContext()
    return sharedAudioContext
  } catch {
    return null
  }
}

/** Call during the gift button gesture so mobile browsers can unlock audio. */
export function prepareGiftAudio() {
  const context = getContext()
  if (context?.state === 'suspended') void context.resume().catch(() => undefined)
}

function addTone(
  context: AudioContext,
  frequency: number,
  startAt: number,
  duration: number,
  volume: number,
  waveform: OscillatorType = 'sine',
) {
  const oscillator = context.createOscillator()
  const envelope = context.createGain()
  oscillator.type = waveform
  oscillator.frequency.setValueAtTime(frequency, startAt)
  envelope.gain.setValueAtTime(0.0001, startAt)
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), startAt + 0.012)
  envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + duration)
  oscillator.connect(envelope)
  envelope.connect(context.destination)
  oscillator.start(startAt)
  oscillator.stop(startAt + duration + 0.025)
}

/**
 * Original, locally synthesized Tikora gift cues.
 * Light gifts get a bright three-note sparkle; premium gifts get a fuller bell;
 * repeated gifts get a rising combo flourish. No external audio assets needed.
 */
function playSyntheticGiftSound(totalCoins: number, comboCount = 1) {
  const context = getContext()
  if (!context) return
  if (context.state === 'suspended') void context.resume().catch(() => undefined)

  const start = context.currentTime + 0.015
  if (comboCount > 1) {
    const notes = [440, 554.37, 659.25, 783.99, 987.77, 1174.66]
    const steps = Math.min(6, Math.max(2, Math.floor(comboCount)))
    for (let i = 0; i < steps; i += 1) {
      const at = start + i * 0.065
      const frequency = notes[i] * (1 + Math.min(comboCount, 20) * 0.002)
      addTone(context, frequency, at, 0.22, 0.075, i % 2 === 0 ? 'triangle' : 'sine')
    }
    addTone(context, 1567.98, start + steps * 0.065, 0.42, 0.06, 'sine')
    return
  }

  if (totalCoins >= 500) {
    addTone(context, 392, start, 0.48, 0.085, 'sine')
    addTone(context, 523.25, start + 0.055, 0.52, 0.075, 'triangle')
    addTone(context, 783.99, start + 0.11, 0.56, 0.07, 'sine')
    addTone(context, 1174.66, start + 0.19, 0.62, 0.055, 'sine')
    return
  }

  addTone(context, 659.25, start, 0.2, 0.065, 'triangle')
  addTone(context, 830.61, start + 0.055, 0.23, 0.06, 'sine')
  addTone(context, 987.77, start + 0.11, 0.32, 0.05, 'sine')
}


/**
 * Prefer the user's verified, licensed recording. Preserve the original local
 * cue as a fallback until a real asset is selected and successfully played.
 */
export function playTikoraGiftSound(totalCoins: number, comboCount = 1) {
  void playPreferredAudio('virtual_gifts').then((played) => {
    if (!played) playSyntheticGiftSound(totalCoins, comboCount)
  }).catch(() => playSyntheticGiftSound(totalCoins, comboCount))
}
