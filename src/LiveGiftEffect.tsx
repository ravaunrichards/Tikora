import { useState } from 'react'
import './live-gift-effect.css'
import Tikora3DModelViewer from './Tikora3DModelViewer'

export type LiveGiftAsset = {
  assetType: '2d' | '3d' | 'cinematic' | 'fullscreen'
  assetUrl: string
  previewUrl: string | null
  animationConfig: Record<string, unknown>
}

type Props = {
  giftName: string
  emoji: string
  asset: LiveGiftAsset | null
  durationMs: number
  detail?: string
  artworkUrl?: string | null
  fallbackArtworkUrl?: string | null
  animationKey?: string
}

function safeHttps(value: string | null | undefined): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

function safeImage(value: string | null | undefined): string | null {
  if (!value) return null
  if (value.startsWith('data:image/svg+xml;charset=UTF-8,')) return value
  return safeHttps(value)
}

function mediaKind(value: string | null): 'video' | 'image' | 'unsupported' {
  if (!value) return 'unsupported'
  if (value.startsWith('data:image/svg+xml')) return 'image'
  const path = value.split('?')[0].split('#')[0].toLowerCase()
  if (/\.(mp4|webm)$/.test(path)) return 'video'
  if (/\.(gif|webp|png|jpe?g|avif)$/.test(path)) return 'image'
  return 'unsupported'
}

function glbModel(value: string | null): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.pathname.toLowerCase().endsWith('.glb') ? url.toString() : null
  } catch {
    return null
  }
}

export default function LiveGiftEffect({ giftName, emoji, asset, durationMs, detail, artworkUrl, fallbackArtworkUrl, animationKey }: Props) {
  const [mediaFailed, setMediaFailed] = useState(false)
  const [artworkFailed, setArtworkFailed] = useState(false)
  const assetUrl = safeHttps(asset?.assetUrl)
  const previewUrl = safeHttps(asset?.previewUrl)
  const artwork = safeHttps(artworkUrl)
  const fallbackArtwork = safeImage(fallbackArtworkUrl)
  const kind = mediaKind(assetUrl)
  const previewKind = mediaKind(previewUrl)
  const type = asset?.assetType ?? (artwork ? '3d' : '2d')
  const modelUrl = type === '3d' ? glbModel(assetUrl) : null
  const displayUrl = !mediaFailed && assetUrl && kind !== 'unsupported'
    ? assetUrl
    : !mediaFailed && previewUrl && previewKind !== 'unsupported'
      ? previewUrl
      : !artworkFailed && artwork
        ? artwork
        : fallbackArtwork
  const displayKind = !mediaFailed && assetUrl && kind !== 'unsupported'
    ? kind
    : !mediaFailed && previewUrl && previewKind !== 'unsupported'
      ? previewKind
      : displayUrl ? 'image' : 'unsupported'
  const safeAnimationKey = ['tikora-spark', 'tikora-burst', 'tikora-arrival', 'tikora-cinematic'].includes(animationKey ?? '') ? animationKey : 'tikora-spark'
  const boundedDuration = Math.max(1200, Math.min(10000, Number.isFinite(durationMs) ? durationMs : 4600))

  return (
    <div className={'live-gift-effect live-gift-effect-' + type} style={{ animationDuration: boundedDuration + 'ms' }} aria-label={giftName + ' gift animation'}>
      <div className="live-gift-effect-glow" />
      <div className={"live-gift-effect-media gift-animation-" + safeAnimationKey}>
        {modelUrl ? (
          <Tikora3DModelViewer
            src={modelUrl}
            posterUrl={previewKind === 'image' ? previewUrl : artwork ?? fallbackArtwork}
            alt={giftName + ' TIKORA 3D gift model'}
            autoRotate
          />
        ) : displayUrl && displayKind === 'video' ? (
          <video key={displayUrl} src={displayUrl} autoPlay muted playsInline preload="auto" onError={() => setMediaFailed(true)} />
        ) : displayUrl && displayKind === 'image' ? (
          <img src={displayUrl} alt="" onError={() => { if (displayUrl === artwork) setArtworkFailed(true); else setMediaFailed(true) }} />
        ) : (
          <span className="live-gift-effect-fallback" aria-hidden="true">{emoji || '🎁'}</span>
        )}
      </div>
      <div className="live-gift-effect-caption"><strong>{giftName}</strong>{detail && <span>{detail}</span>}<span>{type === '3d' ? displayKind === 'image' ? '3D artwork preview' : '3D gift effect' : type === 'cinematic' ? 'Cinematic gift' : type === 'fullscreen' ? 'Special gift' : 'LIVE gift'}</span></div>
    </div>
  )
}
