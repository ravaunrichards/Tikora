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
  soundtrackUrl?: string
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

export const creators: Creator[] = [
  { id: 'nia', name: 'Nia James', handle: '@niaonair', initials: 'NJ', color: 'linear-gradient(135deg,#f7a1c4,#7541a8)', followers: '24.8K', category: 'Music', live: true, verified: true, region: 'Caribbean' },
  { id: 'marc', name: 'Marcus Reid', handle: '@marcusmakes', initials: 'MR', color: 'linear-gradient(135deg,#2dd4bf,#2563eb)', followers: '18.2K', category: 'Creator', live: true, region: 'North America' },
  { id: 'keisha', name: 'Keisha Bloom', handle: '@keishabloom', initials: 'KB', color: 'linear-gradient(135deg,#fbbf24,#fb7185)', followers: '12.6K', category: 'Lifestyle', verified: true, region: 'Caribbean' },
  { id: 'jay', name: 'Jay Rivers', handle: '@jayriverslive', initials: 'JR', color: 'linear-gradient(135deg,#818cf8,#22d3ee)', followers: '9.4K', category: 'Gaming', live: true, region: 'North America' },
  { id: 'sol', name: 'Sol Bennett', handle: '@solsunday', initials: 'SB', color: 'linear-gradient(135deg,#fb923c,#e879f9)', followers: '7.1K', category: 'Talk', live: true, region: 'Europe' },
  { id: 'dev', name: 'Dev Carter', handle: '@devafterdark', initials: 'DC', color: 'linear-gradient(135deg,#a3e635,#14b8a6)', followers: '5.8K', category: 'Comedy', region: 'Caribbean' },
]

export const initialPosts: FeedPost[] = [
  { id: 'post-1', creatorId: 'nia', caption: 'A little rehearsal before the lights come on ✨ What song should be next?', topic: 'Music', art: 'art-sunset', likes: 1284, comments: 86, time: '12 min ago' },
  { id: 'post-2', creatorId: 'marc', caption: 'Building something new, one frame at a time. The process is the fun part.', topic: 'Creator life', art: 'art-neon', likes: 842, comments: 42, time: '31 min ago' },
  { id: 'post-3', creatorId: 'keisha', caption: 'Sunday reset 🌿 Take the time to pour a little back into yourself.', topic: 'Lifestyle', art: 'art-garden', likes: 2160, comments: 119, time: '1 hr ago' },
]

export const gifts: Gift[] = referenceGiftCatalogue

export const coHostReferenceAssets = [
  { name: "Co-host overview · Nov 16 · 19:17", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261116_191741_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261116_191741_TikTok.jpg" },
  { name: "Co-host invitation · Nov 16 · 19:20", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261116_192002_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261116_192002_TikTok.jpg" },
  { name: "Host discovery · Nov 16 · 19:21", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261116_192116_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261116_192116_TikTok.jpg" },
  { name: "Host stage · Nov 16 · 19:35", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261116_193513_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261116_193513_TikTok.jpg" },
  { name: "Host options · Nov 16 · 21:50", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261116_215030_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261116_215030_TikTok.jpg" },
  { name: "Co-host room · Nov 16 · 22:24", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261116_222412_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261116_222412_TikTok.jpg" },
  { name: "Co-host invitation · Nov 18 · 14:50", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261118_145028_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261118_145028_TikTok.jpg" },
  { name: "Host discovery · Nov 18 · 17:17", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261118_171738_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261118_171738_TikTok.jpg" },
  { name: "Host stage · Nov 18 · 17:26", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261118_172639_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261118_172639_TikTok.jpg" },
  { name: "Co-host options · Nov 18 · 17:34", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261118_173407_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261118_173407_TikTok.jpg" },
  { name: "Co-host room · Nov 18 · 17:37", image: "https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/co%20host%20reference/Screenshot_20261118_173747_TikTok.jpg", source: "https://github.com/ravaunrichards/Temporary-Reference/blob/main/Crop%20References/co%20host%20reference/Screenshot_20261118_173747_TikTok.jpg" },
] as const

export const multiGuestLayouts = [
  { name: 'Side by Side', detail: 'Two guest panels side by side', slots: 2, icon: '▥', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Side%20by%20Side.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Side by Side.jpg' },
  { name: 'Fixed Grid', detail: 'Stable 3 × 3 guest grid', slots: 9, icon: '▦', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Fixed%20Grid.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Fixed Grid.jpg' },
  { name: 'Fluid Grid', detail: 'Responsive guest grid', slots: 9, icon: '▤', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Fluid%20Grid.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Fluid Grid.jpg' },
  { name: 'Fixed Panel', detail: 'Primary guest with fixed participant panels', slots: 5, icon: '▣', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Fixed%20Panel.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Fixed Panel.jpg' },
  { name: 'Fluid Panel', detail: 'Primary guest with flexible participant panels', slots: 5, icon: '▧', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Fluid%20Panel.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Fluid Panel.jpg' },
  { name: 'Full Screen', detail: 'One guest fills the stage', slots: 1, icon: '□', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Full%20Screen.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Full Screen.jpg' },
  { name: 'Roundtable 1', detail: 'Balanced roundtable layout', slots: 4, icon: '◫', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Roundtable%201.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Roundtable 1.jpg' },
  { name: 'Roundtable 2', detail: 'Wide roundtable layout', slots: 6, icon: '◩', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Roundtable%202.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Roundtable 2.jpg' },
  { name: 'Spotlight', detail: 'Spotlight guest plus supporting participants', slots: 5, icon: '◪', image: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Crop%20References/Guests%20Layout/png/Spotlight.png', referenceImage: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Guests%20Layout/Spotlight.jpg' },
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
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/League/Screenshot_20261112_020335_TikTok%281%29.jpg',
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
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/League/Screenshot_20261112_020335_TikTok%282%29.jpg',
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
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/League/Screenshot_20261112_020335_TikTok%283%29.jpg',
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
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/League/Screenshot_20261112_020335_TikTok%284%29.jpg',
  },
  {
    id: 'D2-D5',
    name: 'League D2–D5',
    fragments: [
      { value: '0', range: 'Bottom 99%' },
      { value: '1', range: 'Top 20%' },
      { value: '2', range: 'Top 10%' },
    ],
    reference: 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/League/Screenshot_20261112_020350_TikTok%281%29.jpg',
  },
] as const

export const giftCatalogueReference = 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Video%20Gifts/Video%20Gifts.jpg'
export const defaultAvatarReference = '/assets/reference-selected/avatars/default-profile-avatar-3d.svg'

/** Individually supplied level icons, extracted from Temporary-Reference without shipping screenshot sheets. */
export const gifterLevelBadgeAsset = (level: number) => {
  const safeLevel = Math.min(50, Math.max(1, Math.floor(level)))
  return `/assets/reference-selected/gifter-levels/level_${String(safeLevel).padStart(2, '0')}.png`
}
export const gifterRewardsReference = 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Gifters%20Rewards.png'
export const gifterProgressionReference = 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/Gifters%20Badge%20Progressions.png'
export const audioOnlyReference = 'https://raw.githubusercontent.com/ravaunrichards/Temporary-Reference/main/audio%20only%20live/audio-only%20mode.jpg'

export const leagueFragments = [
  { fragments: '-1', range: 'Bottom 99%', label: 'Needs a boost' },
  { fragments: '0', range: 'Top 60%', label: 'Rising' },
  { fragments: '1', range: 'Top 20%', label: 'Contender' },
  { fragments: '2', range: 'Top 10%', label: 'Elite' },
  { fragments: '3', range: 'Top 1%', label: 'Champion' },
]

export const leaderboard = [
  { name: 'Nia James', handle: '@niaonair', points: '18,420', initials: 'NJ', color: 'linear-gradient(135deg,#f7a1c4,#7541a8)' },
  { name: 'Marcus Reid', handle: '@marcusmakes', points: '16,870', initials: 'MR', color: 'linear-gradient(135deg,#2dd4bf,#2563eb)' },
  { name: 'Keisha Bloom', handle: '@keishabloom', points: '14,205', initials: 'KB', color: 'linear-gradient(135deg,#fbbf24,#fb7185)' },
  { name: 'Jay Rivers', handle: '@jayriverslive', points: '11,940', initials: 'JR', color: 'linear-gradient(135deg,#818cf8,#22d3ee)' },
  { name: 'Sol Bennett', handle: '@solsunday', points: '9,610', initials: 'SB', color: 'linear-gradient(135deg,#fb923c,#e879f9)' },
]

export const chats = [
  { id: 'c1', name: 'Nia James', initials: 'NJ', color: 'linear-gradient(135deg,#f7a1c4,#7541a8)', message: 'That live was so much fun!', time: '2m', unread: 2 },
  { id: 'c2', name: 'Marcus Reid', initials: 'MR', color: 'linear-gradient(135deg,#2dd4bf,#2563eb)', message: 'Sent you the room layout.', time: '1h', unread: 0 },
  { id: 'c3', name: 'Keisha Bloom', initials: 'KB', color: 'linear-gradient(135deg,#fbbf24,#fb7185)', message: 'Are we still on for tonight?', time: '3h', unread: 1 },
]


/** Cumulative gift-coin thresholds for the 50 gifter levels in the supplied reference. */
export const gifterLevelThresholds = [
  1, 8, 18, 34, 56, 90, 140, 220, 340, 530, 820, 1260, 1920, 2840, 4340, 6420, 9280, 13500, 19400, 27600, 39600, 54600, 75800, 105000, 144000, 196000, 265000, 357000, 478000, 637000, 845000, 1120000, 1470000, 1920000, 2500000, 3230000, 4180000, 5380000, 6890000, 8780000, 11200000, 14100000, 17800000, 22300000, 30000000, 37500000, 47500000, 60000000, 75000000, 97500000,
] as const
