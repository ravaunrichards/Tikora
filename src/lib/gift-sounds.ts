import { playPreferredAudio } from './audio-assets'

/**
 * Gift audio now comes only from the user's selected, verified real recording.
 * No oscillator or synthesized fallback is generated when no licensed asset exists.
 */
export function prepareGiftAudio() {
  // Kept as a compatibility hook for existing gesture handlers.
  // Playback is started only after a verified private-storage asset is resolved.
}

export function playTikoraGiftSound(_totalCoins: number, _comboCount = 1) {
  void playPreferredAudio('virtual_gifts')
}
