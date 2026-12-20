import { referenceGiftCatalogue } from './gift-catalog'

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

export const gifts: Gift[] = referenceGiftCatalogue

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
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-UI-UX-References/main/references/League/Screenshot_20261112_020335_TikTok(1).jpg',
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
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-UI-UX-References/main/references/League/Screenshot_20261112_020335_TikTok(2).jpg',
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
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-UI-UX-References/main/references/League/Screenshot_20261112_020335_TikTok(3).jpg',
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
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-UI-UX-References/main/references/League/Screenshot_20261112_020335_TikTok(4).jpg',
  },
  {
    id: 'D2-D5',
    name: 'League D2–D5',
    fragments: [
      { value: '0', range: 'Bottom 99%' },
      { value: '1', range: 'Top 20%' },
      { value: '2', range: 'Top 10%' },
    ],
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Tikora-UI-UX-References/main/references/League/Screenshot_20261112_020350_TikTok(1).jpg',
  },
] as const

export const giftCatalogueReference = 'https://raw.githubusercontent.com/ravaunrichards/Tikora-UI-UX-References/main/references/Video%20Gifts/Video%20Gifts.jpg'
export const defaultAvatarReference = '/assets/reference-selected/avatars/default-profile-avatar-3d.svg'

/** Individually supplied level icons, extracted from Temporary-Reference without shipping screenshot sheets. */
export const gifterLevelBadgeAsset = (level: number) => {
  const safeLevel = Math.min(50, Math.max(1, Math.floor(level)))
  return `/assets/reference-selected/gifter-levels/level_${String(safeLevel).padStart(2, '0')}.png`
}
export const gifterRewardsReference = '/assets/library/gifts/gifter-rewards-sheet.png'
export const gifterProgressionReference = '/assets/library/badges/gifter-badge-progressions.png'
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

/** Cumulative gift-coin thresholds for the 50 gifter levels in the supplied reference. */
export const gifterLevelThresholds = [
  1, 8, 18, 34, 56, 90, 140, 220, 340, 530, 820, 1260, 1920, 2840, 4340, 6420, 9280, 13500, 19400, 27600, 39600, 54600, 75800, 105000, 144000, 196000, 265000, 357000, 478000, 637000, 845000, 1120000, 1470000, 1920000, 2500000, 3230000, 4180000, 5380000, 6890000, 8780000, 11200000, 14100000, 17800000, 22300000, 30000000, 37500000, 47500000, 60000000, 75000000, 97500000,
] as const
