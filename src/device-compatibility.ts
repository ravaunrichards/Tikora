/**
 * Runtime device profile detection for progressive enhancement.
 * This reports browser-exposed capabilities only; it never assumes that a
 * manufacturer/model family supports a feature merely because it is listed.
 */
export type TikoraDeviceProfile = {
  platform: 'ios' | 'android' | 'windows' | 'macos' | 'chromeos' | 'linux' | 'unknown'
  formFactor: 'phone' | 'tablet' | 'desktop' | 'tv' | 'unknown'
  pointer: 'coarse' | 'fine' | 'mixed' | 'unknown'
  touch: boolean
  reducedMotion: boolean
  standalone: boolean
  viewportWidth: number
  viewportHeight: number
  pixelRatio: number
  capabilities: {
    camera: boolean
    microphone: boolean
    mediaDevices: boolean
    getDisplayMedia: boolean
    bluetooth: boolean
    usb: boolean
    nfc: boolean
    geolocation: boolean
    notifications: boolean
    serviceWorker: boolean
    webgl: boolean
    gamepad: boolean
  }
}

function safeMatchMedia(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false
}

function detectPlatform(): TikoraDeviceProfile['platform'] {
  if (typeof navigator === 'undefined') return 'unknown'
  const ua = navigator.userAgent || ''
  const platform = (navigator.platform || '').toLowerCase()
  if (/android/i.test(ua)) return 'android'
  if (/iphone|ipad|ipod/i.test(ua) || (platform === 'macintel' && navigator.maxTouchPoints > 1)) return 'ios'
  if (/win/i.test(platform) || /windows/i.test(ua)) return 'windows'
  if (/mac/i.test(platform) || /macintosh/i.test(ua)) return 'macos'
  if (/cros/i.test(ua)) return 'chromeos'
  if (/linux/i.test(platform) || /linux/i.test(ua)) return 'linux'
  return 'unknown'
}

function detectFormFactor(): TikoraDeviceProfile['formFactor'] {
  if (safeMatchMedia('(display-mode: television)').matches) return 'tv'
  const width = typeof window === 'undefined' ? 0 : window.innerWidth
  const height = typeof window === 'undefined' ? 0 : window.innerHeight
  const shortSide = Math.min(width, height)
  const coarse = safeMatchMedia('(pointer: coarse)')
  const touch = typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0
  if (coarse && touch && shortSide > 0 && shortSide < 600) return 'phone'
  if ((coarse && touch) || (shortSide >= 600 && shortSide < 1100)) return 'tablet'
  if (width >= 1100 || safeMatchMedia('(pointer: fine)').matches) return 'desktop'
  return 'unknown'
}

export function getTikoraDeviceProfile(): TikoraDeviceProfile {
  const mediaDevices = typeof navigator !== 'undefined' && !!navigator.mediaDevices
  const mediaDevicesApi = mediaDevices ? navigator.mediaDevices : undefined
  const pointerCoarse = safeMatchMedia('(pointer: coarse)')
  const pointerFine = safeMatchMedia('(pointer: fine)')
  const pointer = pointerCoarse && pointerFine ? 'mixed' : pointerCoarse ? 'coarse' : pointerFine ? 'fine' : 'unknown'
  const standalone = safeMatchMedia('(display-mode: standalone)')
    || (typeof navigator !== 'undefined' && 'standalone' in navigator && Boolean((navigator as Navigator & { standalone?: boolean }).standalone))
  let webgl = false
  if (typeof document !== 'undefined') {
    try {
      const canvas = document.createElement('canvas')
      webgl = !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
    } catch { webgl = false }
  }
  return {
    platform: detectPlatform(),
    formFactor: detectFormFactor(),
    pointer,
    touch: typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0,
    reducedMotion: safeMatchMedia('(prefers-reduced-motion: reduce)'),
    standalone,
    viewportWidth: typeof window === 'undefined' ? 0 : window.innerWidth,
    viewportHeight: typeof window === 'undefined' ? 0 : window.innerHeight,
    pixelRatio: typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1,
    capabilities: {
      camera: !!mediaDevicesApi?.getUserMedia,
      microphone: !!mediaDevicesApi?.getUserMedia,
      mediaDevices,
      getDisplayMedia: !!mediaDevicesApi?.getDisplayMedia,
      bluetooth: typeof navigator !== 'undefined' && 'bluetooth' in navigator,
      usb: typeof navigator !== 'undefined' && 'usb' in navigator,
      nfc: typeof navigator !== 'undefined' && 'NDEFReader' in window,
      geolocation: typeof navigator !== 'undefined' && !!navigator.geolocation,
      notifications: typeof window !== 'undefined' && 'Notification' in window,
      serviceWorker: typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
      webgl,
      gamepad: typeof navigator !== 'undefined' && 'getGamepads' in navigator,
    },
  }
}

/** Add non-invasive CSS hooks; re-evaluate on resize/orientation changes. */
export function initializeTikoraDeviceCompatibility(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return () => undefined
  const root = document.documentElement
  const apply = () => {
    const profile = getTikoraDeviceProfile()
    root.dataset.tikoraPlatform = profile.platform
    root.dataset.tikoraFormFactor = profile.formFactor
    root.dataset.tikoraPointer = profile.pointer
    root.dataset.tikoraReducedMotion = String(profile.reducedMotion)
    root.style.setProperty('--tikora-viewport-width', profile.viewportWidth + 'px')
    root.style.setProperty('--tikora-viewport-height', profile.viewportHeight + 'px')
  }
  apply()
  window.addEventListener('resize', apply, { passive: true })
  window.addEventListener('orientationchange', apply, { passive: true })
  window.addEventListener('pageshow', apply, { passive: true })
  return () => {
    window.removeEventListener('resize', apply)
    window.removeEventListener('orientationchange', apply)
    window.removeEventListener('pageshow', apply)
  }
}
