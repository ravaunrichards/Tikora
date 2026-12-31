import { tikoraGiftCatalogue } from './gift-catalog'

export type Creator = {
  id: string
  name: string
  handle: string
  initials: string
  color: string
  followers: string
  category: string
  live?: boolean
  verified?: boolean
  region?: string
  likesCount?: number
  coverUrl?: string
}

export type FeedPost = {
  id: string
  creatorId: string
  caption: string
  topic: string
  art: string
  likes: number
  comments: number
  time: string
  visibility?: 'public' | 'followers' | 'private'
  mediaUrl?: string
  mediaType?: 'image' | 'video'
  mediaItems?: Array<{ url: string; type: 'image' | 'video' }>
  soundtrackUrl?: string
  subtitleUrl?: string
  reposts?: number
  shares?: number
}

export type Gift = {
  id: string
  name: string
  emoji: string
  coins: number
  tier: 'Starter' | 'Classic' | 'Premium' | 'Elite'
  category?: string
  animationKey?: string
  soundKey?: string | null
  comboWindowSeconds?: number
  imageUrl?: string
  sourceUrl?: string
}

export const creators: Creator[] = []

export const initialPosts: FeedPost[] = []

const tikoraGiftNameById = new Map<string, string>(
  tikoraGiftCatalogue.map((gift) => [gift.id, gift.name] as const),
)

export function tikoraGiftDisplayName(giftId: string, fallbackName: string) {
  return tikoraGiftNameById.get(giftId) ?? fallbackName
}

/** Runtime catalogue contains only original TIKORA names, price tiers and animation presets. */
export const gifts: Gift[] = tikoraGiftCatalogue.map((gift) => ({ ...gift }))

export const coHostReferenceAssets = [
  { name: "Co-host overview · Nov 16 · 19:17", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_191741_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_191741_TikTok.jpg" },
  { name: "Co-host invitation · Nov 16 · 19:20", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_192002_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_192002_TikTok.jpg" },
  { name: "Host discovery · Nov 16 · 19:21", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_192116_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_192116_TikTok.jpg" },
  { name: "Host stage · Nov 16 · 19:35", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_193513_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_193513_TikTok.jpg" },
  { name: "Host options · Nov 16 · 21:50", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_215030_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_215030_TikTok.jpg" },
  { name: "Co-host room · Nov 16 · 22:24", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_222412_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261116_222412_TikTok.jpg" },
  { name: "Co-host invitation · Nov 18 · 14:50", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_145028_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_145028_TikTok.jpg" },
  { name: "Host discovery · Nov 18 · 17:17", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_171738_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_171738_TikTok.jpg" },
  { name: "Host stage · Nov 18 · 17:26", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_172639_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_172639_TikTok.jpg" },
  { name: "Co-host options · Nov 18 · 17:34", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_173407_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_173407_TikTok.jpg" },
  { name: "Co-host room · Nov 18 · 17:37", image: "https://raw.githubusercontent.com/ravaunrichards/Tikora-CoHost-References/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_173747_TikTok.jpg", source: "https://github.com/ravaunrichards/Tikora-CoHost-References/blob/main/references/Crop%20References/co%20host%20reference/Screenshot_20261118_173747_TikTok.jpg" },
] as const

export const multiGuestLayouts = [
  { name: 'Side by Side', detail: 'Two wide seats above two rows of four compact seats', slots: 10, icon: '▥', image: '/assets/library/layouts/side-by-side.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Side%20by%20Side.jpg' },
  { name: 'Fixed Grid', detail: 'Fixed three-by-three guest grid', slots: 9, icon: '▦', image: '/assets/library/layouts/fixed-grid.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Fixed%20Grid.jpg' },
  { name: 'Fluid Grid', detail: 'One large guest panel with two stacked side panels', slots: 3, icon: '▤', image: '/assets/library/layouts/fluid-grid.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Fluid%20Grid.jpg' },
  { name: 'Fixed Panel', detail: 'One large guest panel with three fixed side panels', slots: 4, icon: '▣', image: '/assets/library/layouts/fixed-panel.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Fixed%20Panel.jpg' },
  { name: 'Fluid Panel', detail: 'One full-stage panel with two compact lower-right panels', slots: 3, icon: '▧', image: '/assets/library/layouts/fluid-panel.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Fluid%20Panel.jpg' },
  { name: 'Full Screen', detail: 'One guest fills the entire stage', slots: 1, icon: '□', image: '/assets/library/layouts/full-screen.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Full%20Screen.jpg' },
  { name: 'Roundtable 1', detail: 'Eight balanced seats in two columns of four', slots: 8, icon: '◫', image: '/assets/library/layouts/roundtable-1.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Roundtable%201.jpg' },
  { name: 'Roundtable 2', detail: 'One central seat with four compact seats on each side', slots: 9, icon: '◩', image: '/assets/library/layouts/roundtable-2.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Roundtable%202.jpg' },
  { name: 'Spotlight', detail: 'One spotlight seat above two rows of four compact seats', slots: 9, icon: '◪', image: '/assets/library/layouts/spotlight.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Multi-Guest-References/main/references/Guests%20Layout/Spotlight.jpg' },
] as const

function leagueTierArtworkAsset(tierId: string) {
  const paletteIndex = tierId === 'A' ? 0 : tierId === 'B' ? 1 : tierId === 'C' ? 2 : tierId === 'D' ? 3 : 4
  const palettes = [
    ['#e7c477', '#805b22'], ['#c9d7e9', '#526c91'], ['#c98d66', '#74442d'],
    ['#7da9d5', '#294c78'], ['#9b8bd6', '#493c83'],
  ]
  const palette = palettes[paletteIndex]
  return dataSvg(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 180"><defs><linearGradient id="league-' + paletteIndex + '" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".42" stop-color="' + palette[0] + '"/><stop offset="1" stop-color="' + palette[1] + '"/></linearGradient></defs>' +
    '<rect width="360" height="180" rx="18" fill="#111a2b"/><path d="M180 17 224 35 224 91 180 122 136 91 136 35z" fill="' + palette[1] + '" stroke="' + palette[0] + '" stroke-width="5"/>' +
    '<path d="M180 26 213 40 213 85 180 108 147 85 147 40z" fill="url(#league-' + paletteIndex + ')"/>' +
    '<path d="M180 38 198 66 180 91 162 66z" fill="' + palette[1] + '" opacity=".65"/>' +
    '<text x="180" y="72" text-anchor="middle" font-family="Arial,sans-serif" font-size="27" font-weight="900" fill="#fff">' + tierId + '</text>' +
    '<text x="180" y="147" text-anchor="middle" font-family="Arial,sans-serif" font-size="15" font-weight="800" letter-spacing="3" fill="' + palette[0] + '">TIKORA LEAGUE</text>' +
    '<text x="180" y="164" text-anchor="middle" font-family="Arial,sans-serif" font-size="8" letter-spacing="2" fill="#aab8cf">ORIGINAL RANKING CREST</text></svg>',
  )
}

export const leagueTiers = [
  {
    id: 'A',
    name: 'League A',
    fragments: [
      { value: '-1', range: 'Bottom 99%' },
      { value: '0', range: 'Top 60%' },
      { value: '1', range: 'Top 20%' },
      { value: '2', range: 'Top 10%' },
      { value: '3', range: 'Top 1%' },
    ],
    artwork: leagueTierArtworkAsset('A'),
  },
  {
    id: 'B',
    name: 'League B',
    fragments: [
      { value: '-1', range: 'Bottom 99%' },
      { value: '0', range: 'Top 70%' },
      { value: '1', range: 'Top 20%' },
      { value: '2', range: 'Top 10%' },
      { value: '3', range: 'Top 1%' },
    ],
    artwork: leagueTierArtworkAsset('B'),
  },
  {
    id: 'C',
    name: 'League C',
    fragments: [
      { value: '-1', range: 'Bottom 99%' },
      { value: '0', range: 'Top 80%' },
      { value: '1', range: 'Top 20%' },
      { value: '2', range: 'Top 10%' },
    ],
    artwork: leagueTierArtworkAsset('C'),
  },
  {
    id: 'D',
    name: 'League D1',
    fragments: [
      { value: '-1', range: 'Bottom 99%' },
      { value: '0', range: 'Top 80%' },
      { value: '1', range: 'Top 20%' },
      { value: '2', range: 'Top 10%' },
    ],
    artwork: leagueTierArtworkAsset('D'),
  },
  {
    id: 'D2-D5',
    name: 'League D2–D5',
    fragments: [
      { value: '0', range: 'Bottom 99%' },
      { value: '1', range: 'Top 20%' },
      { value: '2', range: 'Top 10%' },
    ],
    artwork: leagueTierArtworkAsset('D2-D5'),
  },
] as const

export const defaultAvatarReference = '/assets/reference-selected/avatars/default-profile-avatar-3d.svg'

const badgePalettes = [
  ['#d8e4ef', '#738ba5', '#f4fbff'], ['#e58a52', '#74331e', '#ffd1a2'],
  ['#e9bd70', '#80521e', '#fff0bd'], ['#5fa5ee', '#183e78', '#c5e7ff'],
  ['#d7e9f5', '#657fba', '#ffffff'], ['#b58ae8', '#4c286f', '#ead8ff'],
  ['#53d2df', '#15536b', '#d8ffff'], ['#e9a5a5', '#854b59', '#ffe4e7'],
  ['#e8efff', '#6578b7', '#ffffff'], ['#b9c4d2', '#242d3c', '#f9fbff'],
] as const

const giftPalettes = [
  ['#e8b75e', '#7b4b1e', '#fff0b8'], ['#6dc8d4', '#17516d', '#d6ffff'],
  ['#c29ae9', '#4b286e', '#f0dcff'], ['#ee8f9d', '#7d304c', '#ffe0e9'],
  ['#84c99a', '#245d45', '#e2ffe9'], ['#85a9ee', '#263f81', '#e0ebff'],
  ['#e5a76f', '#75422d', '#ffe6c9'], ['#d8dfe8', '#4b5668', '#ffffff'],
] as const

function dataSvg(svg: string) {
  return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg)
}

function stableHash(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/** Original TIKORA crest artwork; level IDs and server-side thresholds remain unchanged. */
export function gifterLevelBadgeFallback(level: number) {
  const safeLevel = Math.min(50, Math.max(1, Math.floor(level)))
  const family = Math.floor((safeLevel - 1) / 5)
  const step = ((safeLevel - 1) % 5) + 1
  const palette = badgePalettes[family]
  const id = 'gifter-' + safeLevel
  const stars = Array.from({ length: step }, (_, index) => {
    const x = 50 + (index - (step - 1) / 2) * 13
    return '<path d="M ' + x + ' 22 l 2.2 4.8 5.2 .5 -3.9 3.5 1.1 5.1 -4.6 -2.7 -4.6 2.7 1.1 -5.1 -3.9 -3.5 5.2 -.5z" fill="url(#' + id + '-shine)"/>'
  }).join('')
  return dataSvg(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 112">' +
    '<defs><linearGradient id="' + id + '-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + palette[2] + '"/><stop offset=".42" stop-color="' + palette[0] + '"/><stop offset="1" stop-color="' + palette[1] + '"/></linearGradient>' +
    '<linearGradient id="' + id + '-shine" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="' + palette[2] + '"/></linearGradient>' +
    '<filter id="' + id + '-shadow" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="2.5"/></filter></defs>' +
    '<ellipse cx="50" cy="99" rx="29" ry="6" fill="#000" opacity=".28" filter="url(#' + id + '-shadow)"/>' +
    '<path d="M50 4 87 19 91 54 76 83 50 105 24 83 9 54 13 19z" fill="#101827" stroke="url(#' + id + '-metal)" stroke-width="5"/>' +
    '<path d="M50 11 81 24 84 53 71 77 50 95 29 77 16 53 19 24z" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="1.8"/>' +
    '<path d="M50 17 74 28 76 51 66 71 50 84 34 71 24 51 26 28z" fill="' + palette[1] + '" stroke="' + palette[2] + '" stroke-opacity=".72" stroke-width="1.5"/>' +
    '<path d="M50 22 65 42 50 66 35 42z" fill="url(#' + id + '-shine)" opacity=".92"/>' +
    '<path d="M50 27 60 43 50 59 40 43z" fill="' + palette[0] + '"/>' +
    stars +
    '<text x="50" y="77" text-anchor="middle" font-family="Arial,sans-serif" font-size="16" font-weight="900" fill="#fff" stroke="' + palette[1] + '" stroke-width=".7"> ' + safeLevel + '</text>' +
    '<path d="M22 25 32 19M78 25 68 19" stroke="#fff" stroke-opacity=".75" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>',
  )
}

const TIKORA_RECOGNITION_ASSET_ROOT = 'https://raw.githubusercontent.com/ravaunrichards/Tikora_Original_Assets/main/assets'

function recognitionAssetNumber(value: number, maximum: number): string | null {
  const safe = Math.floor(value)
  return Number.isInteger(safe) && safe >= 1 && safe <= maximum ? String(safe).padStart(2, '0') : null
}

/** Static preview fallback generated from the corresponding original 3D badge concept. */
export function gifterLevelBadgePreviewAsset(level: number) {
  const number = recognitionAssetNumber(level, 50)
  return number
    ? TIKORA_RECOGNITION_ASSET_ROOT + '/badges-achievements/gifter-badge-level-' + number + '/prototype/preview.png'
    : gifterLevelBadgeFallback(level)
}

/** Direct GLB model for the corresponding numbered original TIKORA gifter badge concept. */
export function gifterLevelBadgeModelAsset(level: number) {
  const number = recognitionAssetNumber(level, 50)
  return number
    ? TIKORA_RECOGNITION_ASSET_ROOT + '/badges-achievements/gifter-badge-level-' + number + '/prototype/model.glb'
    : null
}

export const gifterLevelBadgeAsset = (level: number) => gifterLevelBadgePreviewAsset(level)

/** Original numbered TIKORA profile ranking ribbon artwork. */
export function tikoraRankingRibbonFallback(position: number) {
  const safePosition = Math.max(1, Math.floor(position))
  const metal = safePosition === 1 ? '#e9c879' : safePosition === 2 ? '#d9e4ef' : safePosition === 3 ? '#c78b63' : '#7da9d5'
  const shadow = safePosition === 1 ? '#8b5d20' : safePosition === 2 ? '#60758d' : safePosition === 3 ? '#70452e' : '#294c78'
  const id = 'rank-' + safePosition
  return dataSvg(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 82">' +
    '<defs><linearGradient id="' + id + '-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".42" stop-color="' + metal + '"/><stop offset="1" stop-color="' + shadow + '"/></linearGradient></defs>' +
    '<path d="M10 5h52v19L51 39 36 31 21 39 10 24z" fill="url(#' + id + '-metal)" stroke="' + shadow + '" stroke-width="2"/>' +
    '<path d="M14 27 24 35 19 74 34 64 36 31 21 39z" fill="' + shadow + '"/><path d="M58 27 48 35 53 74 38 64 36 31 51 39z" fill="' + metal + '" stroke="' + shadow + '" stroke-width="1.5"/>' +
    '<path d="M36 8 59 17 59 44 36 61 13 44 13 17z" fill="' + shadow + '" stroke="' + metal + '" stroke-width="3"/>' +
    '<path d="M36 13 53 20 53 41 36 54 19 41 19 20z" fill="url(#' + id + '-metal)" stroke="#fff" stroke-opacity=".55"/>' +
    '<text x="36" y="39" text-anchor="middle" font-family="Arial,sans-serif" font-size="' + (safePosition > 99 ? 15 : safePosition > 9 ? 18 : 22) + '" font-weight="900" fill="' + shadow + '">' + safePosition + '</text></svg>',
  )
}

/** Static preview for the first ten original 3D numbered ranking ribbon concepts. */
export function tikoraRankingRibbonPreviewAsset(position: number) {
  const number = recognitionAssetNumber(position, 10)
  return number
    ? TIKORA_RECOGNITION_ASSET_ROOT + '/ranking-ribbons/ranking-ribbon-position-' + number + '/prototype/preview.png'
    : tikoraRankingRibbonFallback(position)
}

/** Interactive GLB model for ranking positions 1–10; higher positions keep the SVG fallback. */
export function tikoraRankingRibbonModelAsset(position: number) {
  const number = recognitionAssetNumber(position, 10)
  return number
    ? TIKORA_RECOGNITION_ASSET_ROOT + '/ranking-ribbons/ranking-ribbon-position-' + number + '/prototype/model.glb'
    : null
}

export function tikoraRankingRibbonAsset(position: number) {
  return tikoraRankingRibbonPreviewAsset(position)
}

export function tikoraGiftAnimationKey(coinCost: number) {
  if (coinCost >= 10000) return 'tikora-cinematic'
  if (coinCost >= 1000) return 'tikora-arrival'
  if (coinCost >= 100) return 'tikora-burst'
  return 'tikora-spark'
}

/** Original TIKORA vector fallback while the 3D gift library is loading or unavailable. */
export function giftArtworkFallback(giftId: string, coinCost: number) {
  const hash = stableHash(giftId)
  const priceBand = Math.floor(Math.log10(Math.max(1, coinCost)))
  const palette = giftPalettes[(hash + priceBand) % giftPalettes.length]
  const variant = hash % 8
  const id = 'gift-' + hash.toString(16)
  const symbols = [
    '<path d="M31 42h38v35H31z" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="2"/><path d="M26 35h48v11H26z" fill="' + palette[0] + '"/><path d="M47 35v42M53 35v42" stroke="' + palette[1] + '" stroke-width="4"/><path d="M50 35c-19 0-20-20-8-18 7 1 8 10 8 18 0-8 1-17 8-18 12-2 11 18-8 18z" fill="' + palette[2] + '" stroke="' + palette[1] + '" stroke-width="2"/>',
    '<path d="m50 16 9 21 23 2-17 15 5 23-20-12-20 12 5-23-17-15 23-2z" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="2"/>',
    '<path d="M50 78S17 58 23 38c5-17 25-16 27-2 4-14 24-15 27 2 5 20-27 40-27 40z" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="2"/>',
    '<path d="m24 55 5-27 14 10 7-17 7 17 14-10 5 27-28 20z" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="2"/><path d="M30 55h40" stroke="' + palette[1] + '" stroke-width="4"/>',
    '<circle cx="50" cy="49" r="27" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="3"/><ellipse cx="41" cy="36" rx="9" ry="5" fill="#fff" opacity=".48"/><circle cx="50" cy="49" r="14" fill="none" stroke="' + palette[2] + '" stroke-width="3"/>',
    '<path d="M50 17c-8 13-25 16-25 35 0 16 11 25 25 25s25-9 25-25C75 33 58 30 50 17z" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="2"/><path d="M50 29c-3 10 9 13 4 25-4 8-11 6-12 16" fill="none" stroke="' + palette[2] + '" stroke-width="4"/>',
    '<path d="M30 28h40v8H30zM35 36h30v35H35z" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="2"/><path d="M40 27c0-12 20-12 20 0M43 45h14" fill="none" stroke="' + palette[2] + '" stroke-width="4"/>',
    '<path d="M18 55c12-25 25-31 32-31s20 6 32 31c-17-8-25-4-32 11-7-15-15-19-32-11z" fill="url(#' + id + '-metal)" stroke="' + palette[2] + '" stroke-width="2"/><path d="M50 36v36" stroke="' + palette[2] + '" stroke-width="3"/>',
  ]
  const artwork = symbols[variant]
  return dataSvg(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
    '<defs><linearGradient id="' + id + '-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + palette[2] + '"/><stop offset=".48" stop-color="' + palette[0] + '"/><stop offset="1" stop-color="' + palette[1] + '"/></linearGradient><radialGradient id="' + id + '-glow"><stop stop-color="' + palette[0] + '" stop-opacity=".5"/><stop offset="1" stop-color="' + palette[1] + '" stop-opacity="0"/></radialGradient></defs>' +
    '<circle cx="50" cy="50" r="46" fill="url(#' + id + '-glow)"/><ellipse cx="50" cy="85" rx="25" ry="5" fill="#000" opacity=".2"/>' +
    artwork +
    '<path d="M20 22 28 17M80 22 72 17" stroke="#fff" stroke-opacity=".65" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>',
  )
}

const tikoraGiftPrototypeIds = [
  'gift-abyssal-sovereign',
  'gift-veloce-aether-gt',
  'gift-embermane-crown',
  'gift-astral-meridian',
  'gift-tempest-regent',
] as const

function tikoraGiftPrototypeForId(giftId: string) {
  return tikoraGiftPrototypeIds[stableHash(giftId) % tikoraGiftPrototypeIds.length]
}

export function giftArtworkAsset(giftId: string, coinCost: number) {
  void coinCost
  const prototype = tikoraGiftPrototypeForId(giftId)
  return 'https://raw.githubusercontent.com/ravaunrichards/Tikora_Original_Assets/main/assets/live-gifts/' + prototype + '/prototype/preview.png'
}

/** Interactive GLB concept model for the deterministic prototype preview shown with a gift. */
export function giftModelAsset(giftId: string) {
  const prototype = tikoraGiftPrototypeForId(giftId)
  return 'https://raw.githubusercontent.com/ravaunrichards/Tikora_Original_Assets/main/assets/live-gifts/' + prototype + '/prototype/model.glb'
}

const progressionLabels = ['Spark', 'Ember', 'Crest', 'Aegis', 'Luminary', 'Sovereign', 'Mythic', 'Eternal', 'Ascendant', 'Apex']
export const gifterProgressionReference = dataSvg(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 150"><rect width="720" height="150" rx="18" fill="#111a2b"/>' +
  progressionLabels.map((name, index) => '<g transform="translate(' + (10 + index * 70) + ' 12)"><path d="M24 0 47 10 47 37 24 54 1 37 1 10z" fill="' + badgePalettes[index][0] + '" stroke="' + badgePalettes[index][2] + '" stroke-width="2"/><text x="24" y="31" text-anchor="middle" font-family="Arial" font-size="11" font-weight="900" fill="#142033">' + (index * 5 + 1) + '</text><text x="24" y="74" text-anchor="middle" font-family="Arial" font-size="8" fill="#fff">' + name + '</text><text x="24" y="88" text-anchor="middle" font-family="Arial" font-size="7" fill="#aab8cf">LV ' + (index * 5 + 1) + '–' + (index * 5 + 5) + '</text></g>').join('') +
  '</svg>',
)
export const gifterRewardsReference = dataSvg(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 150"><rect width="520" height="150" rx="18" fill="#111a2b"/>' +
  [5, 15, 25, 35, 50].map((level, index) => '<g transform="translate(' + (25 + index * 98) + ' 16)"><path d="M44 0 79 14 79 57 44 86 9 57 9 14z" fill="' + badgePalettes[Math.floor((level - 1) / 5)][0] + '" stroke="' + badgePalettes[Math.floor((level - 1) / 5)][2] + '" stroke-width="3"/><path d="M44 12 62 41 44 63 26 41z" fill="' + badgePalettes[Math.floor((level - 1) / 5)][2] + '"/><text x="44" y="78" text-anchor="middle" font-family="Arial" font-size="12" font-weight="900" fill="#fff">' + level + '</text><text x="44" y="112" text-anchor="middle" font-family="Arial" font-size="9" fill="#fff">LV ' + level + '</text></g>').join('') +
  '</svg>',
)
export const audioOnlyReference = 'https://raw.githubusercontent.com/ravaunrichards/Tikora-Live-Streaming-References/main/references/audio%20only%20live/audio-only%20mode.jpeg'

export const leagueFragments = [
  { fragments: '-1', range: 'Bottom 99%', label: 'Needs a boost' },
  { fragments: '0', range: 'Top 60%', label: 'Rising' },
  { fragments: '1', range: 'Top 20%', label: 'Contender' },
  { fragments: '2', range: 'Top 10%', label: 'Elite' },
  { fragments: '3', range: 'Top 1%', label: 'Champion' },
]

export const leaderboard: { name: string; handle: string; points: string; initials: string; color: string }[] = []

export const chats: { id: string; name: string; initials: string; color: string; message: string; time: string; unread: number }[] = []

export const gifterLevelNames = [
  'First Spark','Kindled Flame','Bright Ember','Steady Glow','Rising Fire',
  'Warm Welcome','Golden Flicker','Flamekeeper','Radiant Heart','Blazing Crest',
  'Silver Laurel','Gilded Laurel','Crestbearer','Crownward','High Crest',
  'Azure Guard','Sapphire Sentinel','Prism Aegis','Aegis Keeper','Aegis Prime',
  'Starforged','Nova Herald','Luminous Path','Solar Beacon','Luminary Prime',
  'Violet Regent','Amethyst Crown','Royal Constellation','Sovereign Guard','Sovereign Prime',
  'Arcane Signal','Mythic Herald','Celestial Sigil','Mythic Crown','Mythic Prime',
  'Everlight','Eternal Beacon','Eternal Crest','Eternal Crown','Eternal Prime',
  'Skyward Oath','Aurora Ascendant','Ascendant Crest','Ascendant Crown','Ascendant Prime',
  'Diamond Vanguard','Apex Radiance','Apex Sovereign','Apex Crown','Apex Eternal',
] as const

export function gifterLevelDisplayName(level: number) {
  const safeLevel = Math.floor(level)
  if (safeLevel < 1 || safeLevel > 50) return 'Supporter'
  return gifterLevelNames[safeLevel - 1]
}

/** Cumulative gift-coin thresholds for TIKORA's original 50-level gifter progression. */
export const gifterLevelThresholds = [
  1, 8, 18, 34, 56, 90, 140, 220, 340, 530, 820, 1260, 1920, 2840, 4340, 6420, 9280, 13500, 19400, 27600, 39600, 54600, 75800, 105000, 144000, 196000, 265000, 357000, 478000, 637000, 845000, 1120000, 1470000, 1920000, 2500000, 3230000, 4180000, 5380000, 6890000, 8780000, 11200000, 14100000, 17800000, 22300000, 30000000, 37500000, 47500000, 60000000, 75000000, 97500000,
] as const
