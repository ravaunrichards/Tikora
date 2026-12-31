import { useId, type CSSProperties, type ReactNode } from 'react'
import './tikora-icon-3d.css'

export const TIKORA_ICON_LIBRARY = [
  { name: 'home', label: 'Home', category: 'Navigation' }, { name: 'friends', label: 'Friends', category: 'Community' },
  { name: 'live', label: 'LIVE', category: 'Live' }, { name: 'rankings', label: 'Rankings', category: 'Creator' },
  { name: 'gift', label: 'Gifts', category: 'Gifting' }, { name: 'fan-club', label: 'Fan Club', category: 'Community' },
  { name: 'inbox', label: 'Inbox', category: 'Communication' }, { name: 'profile', label: 'Profile', category: 'Account' },
  { name: 'more', label: 'More', category: 'Navigation' }, { name: 'admin', label: 'Admin Centre', category: 'Administration' },
  { name: 'camera', label: 'Camera', category: 'Creation' }, { name: 'microphone', label: 'Microphone', category: 'Creation' },
  { name: 'gaming', label: 'Gaming', category: 'Live' }, { name: 'search', label: 'Search', category: 'Navigation' },
  { name: 'settings', label: 'Settings', category: 'Account' }, { name: 'shield', label: 'Security', category: 'Security' },
  { name: 'video', label: 'Video', category: 'Creation' }, { name: 'meetwave', label: 'MeetWave', category: 'Communication' }, { name: 'academy', label: 'Tikora Academy', category: 'Education' },
  { name: 'short-drama', label: 'Short Drama', category: 'Entertainment' }, { name: 'sparkles', label: 'Effects', category: 'Creation' },
  { name: 'phone', label: 'Phone', category: 'Communication' }, { name: 'chat', label: 'Chat', category: 'Communication' },
  { name: 'share', label: 'Share', category: 'Engagement' }, { name: 'repost', label: 'Repost', category: 'Engagement' },
  { name: 'bookmark', label: 'Bookmark', category: 'Engagement' }, { name: 'audio', label: 'Audio', category: 'Creation' },
  { name: 'calendar', label: 'Calendar', category: 'Tools' }, { name: 'flag', label: 'Report', category: 'Safety' },
  { name: 'qr', label: 'QR Code', category: 'Tools' }, { name: 'analytics', label: 'Analytics', category: 'Creator' },
  { name: 'image', label: 'Image', category: 'Creation' }, { name: 'pixelwave', label: 'PixelWave', category: 'Creation' }, { name: 'notifications', label: 'Notifications', category: 'Communication' },
  { name: 'help', label: 'Help', category: 'Support' }, { name: 'coin', label: 'Tikora Coin', category: 'Monetization' }, { name: 'wallet', label: 'Wallet', category: 'Monetization' }, { name: 'payment-gateway', label: 'Payment Gateway', category: 'Business' },
  { name: 'studio', label: 'Creator Studio', category: 'Creator' }, { name: 'create', label: 'Create', category: 'Creation' },
  { name: 'business', label: 'Business', category: 'Business' }, { name: 'star', label: 'Achievement', category: 'Creator' },
  { name: 'pin', label: 'Pin', category: 'Engagement' }, { name: 'mute', label: 'Mute', category: 'Live' },
  { name: 'emoji', label: 'Emoji', category: 'Communication' }, { name: 'check', label: 'Complete', category: 'Status' }, { name: 'palette', label: 'Themes', category: 'Personalization' },
] as const

export type TikoraIconName =
  | 'home' | 'friends' | 'live' | 'rankings' | 'gift' | 'fan-club'
  | 'inbox' | 'profile' | 'more' | 'admin' | 'camera' | 'microphone'
  | 'gaming' | 'search' | 'settings' | 'shield' | 'video' | 'meetwave' | 'academy' | 'short-drama' | 'sparkles'
  | 'phone' | 'chat' | 'share' | 'repost' | 'bookmark' | 'audio' | 'calendar'
  | 'flag' | 'qr' | 'analytics' | 'image' | 'pixelwave' | 'notifications' | 'help'
  | 'coin' | 'wallet' | 'payment-gateway' | 'studio' | 'create' | 'business' | 'star'
  | 'pin' | 'mute' | 'emoji' | 'check' | 'palette'

type Props = { name: TikoraIconName | string; size?: number; label?: string; className?: string }

const paths: Record<string, ReactNode> = {
  home: <><path d="M7 18.5 20 7.8l13 10.7v13.2H7z" fill="var(--icon-front)"/><path d="m20 7.8 13 10.7-4.2 3.4-8.8-7.2-8.8 7.2L7 18.5z" fill="var(--icon-shine)"/><path d="M17 31.7v-9h6v9" fill="#101010"/><path d="M7 18.5 20 7.8l13 10.7" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></>,
  friends: <><circle cx="20" cy="12" r="6" fill="var(--icon-shine)"/><path d="M8 31c.6-6.2 4.7-9.4 12-9.4s11.4 3.2 12 9.4" fill="var(--icon-front)"/><circle cx="9" cy="15" r="4.2" fill="#d9a83f"/><path d="M2.8 29c.3-4.4 2.4-6.7 6.2-7.2" fill="none" stroke="#fff0bd" strokeWidth="3" strokeLinecap="round"/><circle cx="31" cy="15" r="4.2" fill="#d7a33a"/><path d="M37.2 29c-.3-4.4-2.4-6.7-6.2-7.2" fill="none" stroke="#fff0b5" strokeWidth="3" strokeLinecap="round"/></>,
  live: <><rect x="5" y="7" width="30" height="25" rx="7" fill="var(--icon-front)"/><rect x="8" y="10" width="24" height="19" rx="4" fill="#090909"/><path d="m17 14 9 5.5-9 5.5z" fill="#fff"/><circle cx="29" cy="10" r="4.2" fill="#d39a2e" stroke="#fff0b8" strokeWidth="1.2"/></>,
  rankings: <><path d="M12 8h16v7c0 6-3.2 9.5-8 9.5S12 21 12 15z" fill="var(--icon-gold)"/><path d="M12 11H6v3c0 5 3.1 7 8 7M28 11h6v3c0 5-3.1 7-8 7" fill="none" stroke="#f8d98a" strokeWidth="3" strokeLinecap="round"/><path d="M20 24.5v5M14 32h12" stroke="#e4ad42" strokeWidth="3" strokeLinecap="round"/><path d="m20 10 1.6 3.3 3.7.5-2.7 2.6.6 3.7-3.2-1.8-3.2 1.8.6-3.7-2.7-2.6 3.7-.5z" fill="#fff2c5"/></>,
  gift: <><rect x="6" y="16" width="28" height="17" rx="3" fill="var(--icon-front)"/><path d="M6 16h28v6H6z" fill="var(--icon-shine)"/><path d="M18 16h4v17h-4z" fill="#fff0c5"/><path d="M20 16c-8-1-10-4-7-7 3-3 7 1 7 7Zm0 0c8-1 10-4 7-7-3-3-7 1-7 7Z" fill="var(--icon-gold)"/><path d="M8 17h24" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5"/></>,
  'fan-club': <><path d="M20 32S5 23 5 13.5C5 6 14 4 20 11c6-7 15-5 15 2.5C35 23 20 32 20 32Z" fill="var(--icon-front)"/><path d="M10 13c.5-3 3.2-4.3 6-2.8" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round"/><path d="m20 14 1.4 3 3.3.5-2.4 2.3.6 3.3-2.9-1.6-2.9 1.6.6-3.3-2.4-2.3 3.3-.5z" fill="#fff4d2"/></>,
  inbox: <><path d="M7 9h26l3 20H4z" fill="var(--icon-front)"/><path d="M7 9h26l1 7H6z" fill="var(--icon-shine)"/><path d="M5 23h9l2.5 3h7l2.5-3h9l1 6H4z" fill="#101010"/><path d="M11 14h18" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round"/></>,
  profile: <><circle cx="20" cy="13" r="7" fill="var(--icon-shine)"/><path d="M6 34c.7-8 5.3-12 14-12s13.3 4 14 12" fill="var(--icon-front)"/><path d="M15 11c1.2-2 3-3 5-3" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" fill="none"/></>,
  more: <><circle cx="9" cy="20" r="4.5" fill="var(--icon-front)"/><circle cx="20" cy="20" r="4.5" fill="var(--icon-shine)"/><circle cx="31" cy="20" r="4.5" fill="var(--icon-gold)"/></>,
  admin: <><path d="m20 4 14 7v10c0 8-5.7 13-14 15C11.7 34 6 29 6 21V11z" fill="var(--icon-front)"/><path d="m20 9 9 4.5v7c0 5-3.4 8.2-9 10.2-5.6-2-9-5.2-9-10.2v-7z" fill="#111111"/><path d="m20 13 2 4 4.5.7-3.2 3.1.8 4.5-4.1-2.2-4.1 2.2.8-4.5-3.2-3.1 4.5-.7z" fill="#fff"/></>,
  camera: <><rect x="5" y="11" width="30" height="21" rx="5" fill="var(--icon-front)"/><path d="m13 11 2-4h10l2 4" fill="var(--icon-shine)"/><circle cx="20" cy="21.5" r="7" fill="#111111" stroke="#fff0c2" strokeWidth="2"/><circle cx="20" cy="21.5" r="3.5" fill="var(--icon-shine)"/></>,
  microphone: <><rect x="15" y="5" width="10" height="20" rx="5" fill="var(--icon-front)"/><path d="M9 18v2a11 11 0 0 0 22 0v-2" fill="none" stroke="#e9c46a" strokeWidth="3" strokeLinecap="round"/><path d="M20 31v4m-6 0h12" stroke="#b58a35" strokeWidth="3" strokeLinecap="round"/><path d="M18 9v9" stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" strokeLinecap="round"/></>,
  gaming: <><path d="M10 13h20c4 0 6 3 7 8l1 7c.5 4-3 6-6 3l-5-5H13l-5 5c-3 3-6.5 1-6-3l1-7c1-5 3-8 7-8Z" fill="var(--icon-front)"/><path d="M10 19v7m-3.5-3.5h7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"/><circle cx="28" cy="21" r="1.8" fill="#fff"/><circle cx="32" cy="25" r="1.8" fill="#fff"/></>,
  search: <><circle cx="17" cy="17" r="10" fill="var(--icon-front)"/><path d="m24 24 10 10" stroke="var(--icon-gold)" strokeWidth="6" strokeLinecap="round"/><path d="M12 14c1.5-3 4-4 7-3" stroke="#fff" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round" fill="none"/></>,
  settings: <><path d="m17 4 6 0 1.2 4.2 3 1.7 4.1-1.2 3 5.2-3 3 .1 3.5 3 3-3 5.2-4.1-1.2-3 1.7L23 34h-6l-1.2-4.2-3-1.7-4.1 1.2-3-5.2 3-3-.1-3.5-3-3 3-5.2 4.1 1.2 3-1.7z" fill="var(--icon-front)"/><circle cx="20" cy="20" r="6" fill="#101010" stroke="#f5df9b" strokeWidth="2"/></>,
  academy: <><path d="m3 15 17-10 17 10-17 10z" fill="var(--icon-gold)"/><path d="M8 19v9l12 7 12-7v-9l-12 7z" fill="var(--icon-front)"/><path d="M8 19 20 26l12-7" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.8"/><path d="M36 16v13" stroke="#f5d98c" strokeWidth="2.5" strokeLinecap="round"/><circle cx="36" cy="32" r="2.5" fill="var(--icon-gold)"/></>,
  shield: <><path d="m20 4 14 7v10c0 8-5.7 13-14 15C11.7 34 6 29 6 21V11z" fill="var(--icon-front)"/><path d="m13 20 5 5 10-11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></>,
  video: <><rect x="4" y="9" width="25" height="23" rx="5" fill="var(--icon-front)"/><path d="m29 16 8-5v19l-8-5z" fill="var(--icon-shine)"/><path d="m14 15 8 5.5-8 5.5z" fill="#fff"/></>,
  meetwave: <><rect x="3.5" y="8" width="27" height="22" rx="6" fill="var(--icon-front)"/><path d="m30.5 14 7-4v18l-7-4z" fill="var(--icon-shine)"/><path d="M10 18c2-3 4 3 6 0s4 3 6 0" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round"/><path d="M8 34h24" stroke="var(--icon-gold)" strokeWidth="3" strokeLinecap="round"/><circle cx="33" cy="7" r="4" fill="var(--icon-gold)"/></>,
  'short-drama': <><path d="M7 6h26l-2 9H5z" fill="var(--icon-front)"/><path d="m9 7 5 7m3-7 5 7m3-7 5 7" stroke="#fff0c5" strokeWidth="2.5"/><rect x="6" y="15" width="28" height="21" rx="3" fill="var(--icon-shine)"/><path d="m17 20 10 5.5L17 31z" fill="#fff"/><path d="M9 33h22" stroke="var(--icon-gold)" strokeWidth="2" strokeLinecap="round"/></>,
  sparkles: <><path d="m20 4 3.8 11.2L35 19l-11.2 3.8L20 34l-3.8-11.2L5 19l11.2-3.8z" fill="var(--icon-shine)"/><path d="m32 4 1.8 4.2L38 10l-4.2 1.8L32 16l-1.8-4.2L26 10l4.2-1.8z" fill="var(--icon-gold)"/></>,

  palette: <><path d="M20 4C11 4 4 10.2 4 18c0 7.1 5.7 13 13 13h3.2c2.8 0 4.8-2.1 4.8-4.7 0-1.4-.6-2.7-1.7-3.6-.8-.7-1.3-1.6-1.3-2.6 0-1.7 1.4-3.1 3.1-3.1H29c4 0 7-3 7-6.7C36 7.2 29 4 20 4Z" fill="var(--icon-front)"/><path d="M11 17a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Zm8-5a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Zm8 4a2.4 2.4 0 1 0 0-4.8 2.4 2.4 0 0 0 0 4.8Z" fill="var(--icon-gold)"/><path d="M12 24c2 2 4 2.5 6 2" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round"/><path d="M20 7c-4 0-8 2-10 5" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" strokeLinecap="round"/></>,
  phone: <><path d="M10 5c2-1 6 4 6 6l-3 3c2.1 4.3 5 7.2 9.3 9.3l3-3c2-1 7 3 7 5l-2 7c-.5 1.8-2.3 2.7-4.2 2.1C14.4 31.6 6.4 23.6 3.6 11.9 3.1 10 4 8.2 5.8 7.7z" fill="var(--icon-front)"/><path d="M8 9c1.1 3.7 3.1 6.8 5.8 9.4" stroke="#fff" strokeOpacity=".72" strokeWidth="2" strokeLinecap="round" fill="none"/></>,
  chat: <><path d="M6 9c0-3 2-5 5-5h18c3 0 5 2 5 5v14c0 3-2 5-5 5H17l-9 7v-8c-1.4-.8-2-2.1-2-4z" fill="var(--icon-front)"/><circle cx="14" cy="17" r="2" fill="#fff"/><circle cx="20" cy="17" r="2" fill="#fff"/><circle cx="26" cy="17" r="2" fill="#fff"/><path d="M11 8h16" stroke="#fff" strokeOpacity=".5" strokeWidth="1.5" strokeLinecap="round"/></>,
  share: <><path d="m12 20 16-9M12 20l16 9" stroke="#e7c36b" strokeWidth="4" strokeLinecap="round"/><circle cx="10" cy="20" r="6" fill="var(--icon-front)"/><circle cx="30" cy="9" r="6" fill="var(--icon-shine)"/><circle cx="30" cy="31" r="6" fill="var(--icon-gold)"/><circle cx="8.5" cy="18.5" r="1.7" fill="#fff" opacity=".8"/></>,
  repost: <><path d="M8 12h20l-4-4m4 4-4 4M32 28H12l4 4m-4-4 4-4" fill="none" stroke="var(--icon-front)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><path d="M8 12h6M32 28h-6" stroke="#fff" strokeOpacity=".7" strokeWidth="1.7" strokeLinecap="round"/></>,
  bookmark: <><path d="M10 5h20v30l-10-6-10 6z" fill="var(--icon-front)"/><path d="M14 9h12" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round"/><path d="m20 14 1.5 3 3.3.5-2.4 2.3.6 3.2-3-1.6-3 1.6.6-3.2-2.4-2.3 3.3-.5z" fill="var(--icon-gold)"/></>,
  audio: <><path d="M7 22v-4a13 13 0 0 1 26 0v4" fill="none" stroke="var(--icon-front)" strokeWidth="5" strokeLinecap="round"/><rect x="5" y="20" width="8" height="12" rx="4" fill="var(--icon-shine)"/><rect x="27" y="20" width="8" height="12" rx="4" fill="var(--icon-gold)"/><path d="M10 22v5m20-5v5" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5" strokeLinecap="round"/></>,
  calendar: <><rect x="5" y="8" width="30" height="27" rx="5" fill="var(--icon-front)"/><path d="M5 13c0-3 2-5 5-5h20c3 0 5 2 5 5v5H5z" fill="var(--icon-shine)"/><path d="M12 5v7m16-7v7" stroke="#fff" strokeWidth="3" strokeLinecap="round"/><g fill="#f9e8b6"><rect x="10" y="22" width="4" height="4" rx="1"/><rect x="18" y="22" width="4" height="4" rx="1"/><rect x="26" y="22" width="4" height="4" rx="1"/><rect x="10" y="29" width="4" height="3" rx="1"/><rect x="18" y="29" width="4" height="3" rx="1"/></g></>,
  flag: <><path d="M10 5v30" stroke="#b98a2b" strokeWidth="3" strokeLinecap="round"/><path d="M12 7h20l-4 7 4 7H12z" fill="var(--icon-front)"/><path d="M14 9h14" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round"/><path d="M12 21h16" stroke="#fff" strokeOpacity=".4" strokeWidth="1.3"/></>,
  qr: <><rect x="5" y="5" width="12" height="12" rx="2" fill="var(--icon-front)"/><rect x="8" y="8" width="6" height="6" rx="1" fill="#090909"/><rect x="23" y="5" width="12" height="12" rx="2" fill="var(--icon-shine)"/><rect x="26" y="8" width="6" height="6" rx="1" fill="#090909"/><rect x="5" y="23" width="12" height="12" rx="2" fill="var(--icon-gold)"/><rect x="8" y="26" width="6" height="6" rx="1" fill="#090909"/><path d="M23 23h5v5h-5zm7 0h5v5h-5zm-7 7h5v5h-5zm8 0h4v5h-4z" fill="#e7c36b"/></>,
  analytics: <><path d="M6 34V20h7v14zm11 0V12h7v22zm11 0V5h7v29z" fill="var(--icon-front)"/><path d="m7 16 8-6 7 3 10-8" fill="none" stroke="var(--icon-gold)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d="M27 5h5v5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></>,
  image: <><rect x="4" y="7" width="32" height="26" rx="4" fill="var(--icon-front)"/><rect x="7" y="10" width="26" height="20" rx="2" fill="#101010"/><circle cx="25" cy="16" r="3.2" fill="var(--icon-gold)"/><path d="m8 28 8-9 6 6 4-4 7 7v2H8z" fill="var(--icon-shine)"/><path d="M8 11h12" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" strokeLinecap="round"/></>,
  pixelwave: <><rect x="4" y="7" width="32" height="26" rx="5" fill="var(--icon-front)"/><rect x="7" y="10" width="26" height="20" rx="3" fill="#11131d"/><path d="M9 25c4-8 7 6 11-2s7 5 11-3" fill="none" stroke="var(--icon-shine)" strokeWidth="3" strokeLinecap="round"/><path d="M11 14h8m-8 4h5" stroke="#fff" strokeOpacity=".82" strokeWidth="1.7" strokeLinecap="round"/><path d="m29 4 1.6 3.8L34 9l-3.4 1.2L29 14l-1.3-3.8L24 9l3.7-1.2z" fill="var(--icon-gold)"/></>,
  notifications: <><path d="M10 28V17a10 10 0 0 1 20 0v11l4 4H6z" fill="var(--icon-gold)"/><path d="M14 14c1.5-3 4-4 7-4" stroke="#fff8d9" strokeWidth="2" strokeLinecap="round" fill="none"/><path d="M16 33c1 4 7 4 8 0" fill="none" stroke="#f3c16a" strokeWidth="3" strokeLinecap="round"/><circle cx="30" cy="9" r="4" fill="#c28a24" stroke="#fff0b8" strokeWidth="1.2"/></>,
  help: <><circle cx="20" cy="20" r="16" fill="var(--icon-shine)"/><circle cx="20" cy="20" r="12" fill="#101010" stroke="#e7c36b" strokeWidth="1.5"/><text x="20" y="27" fill="#fff" fontSize="21" fontWeight="800" textAnchor="middle">?</text><circle cx="31" cy="9" r="3" fill="var(--icon-gold)"/></>,
  coin: <><ellipse cx="20" cy="36" rx="12.5" ry="2.1" fill="#000" opacity=".32"/><circle cx="20" cy="19" r="15.6" fill="#8f5b12" stroke="#fff0be" strokeWidth="1.2"/><circle cx="20" cy="18" r="13.1" fill="var(--icon-gold)" stroke="#b67c20" strokeWidth="1.2"/><circle cx="20" cy="18" r="10.7" fill="#5d3c0c" stroke="#fff0b8" strokeWidth="1.05"/><circle cx="20" cy="18" r="8.7" fill="#241a0b" stroke="#d9a849" strokeWidth=".65"/><image href="/assets/brand/tikora-symbol.png" x="12.7" y="10.7" width="14.6" height="14.6" preserveAspectRatio="xMidYMid meet"/><path d="M11.5 8.1c2.4-2.3 5.2-3.4 8.6-3.4" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="1.2" strokeLinecap="round"/><path d="M28.2 27.2c-2.3 2-5.3 3.1-8.2 3.1" fill="none" stroke="#8a5714" strokeWidth="1.1" strokeLinecap="round"/></>,
  wallet: <><rect x="5" y="10" width="30" height="23" rx="5" fill="var(--icon-front)"/><path d="M7 13h24v5H7z" fill="var(--icon-shine)"/><path d="M24 19h12v9H24a4.5 4.5 0 0 1 0-9Z" fill="var(--icon-gold)"/><circle cx="28" cy="23.5" r="1.7" fill="#fff"/><path d="M11 27h8" stroke="#fff" strokeOpacity=".72" strokeWidth="1.6" strokeLinecap="round"/></>,
  'payment-gateway': <><rect x="4" y="8" width="32" height="24" rx="5" fill="var(--icon-front)"/><path d="M5 14h30v5H5z" fill="var(--icon-shine)"/><path d="m13 25 4 4 9-9" fill="none" stroke="var(--icon-gold)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/><circle cx="31" cy="9" r="4" fill="var(--icon-gold)" stroke="#fff0bd" strokeWidth="1"/></>,
  studio: <><path d="M5 14 31 7l4 7-26 7z" fill="var(--icon-shine)"/><rect x="5" y="15" width="30" height="19" rx="3" fill="var(--icon-front)"/><path d="M12 20h5v8h-5zm11 0h5v8h-5z" fill="#101010"/><path d="m20 18 7-12 5 3-7 12" fill="none" stroke="#f7e6b0" strokeWidth="2" strokeLinecap="round"/></>,
  create: <><circle cx="20" cy="20" r="16" fill="var(--icon-shine)"/><circle cx="20" cy="20" r="12" fill="var(--icon-front)"/><path d="M20 12v16m-8-8h16" stroke="#fff" strokeWidth="4" strokeLinecap="round"/><path d="M12 9c2-2 4-3 7-3" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round"/></>,
  business: <><path d="M6 34V12l14-7 14 7v22z" fill="var(--icon-front)"/><path d="M6 12h28v6H6z" fill="var(--icon-shine)"/><path d="M12 22h5v5h-5zm11 0h5v5h-5z" fill="#101010"/><path d="M17 34v-7h6v7" fill="var(--icon-gold)"/></>,
  star: <><path d="m20 4 5 10 11 1.5-8 7.7 1.9 11L20 29l-9.9 5.2 1.9-11-8-7.7L15 14z" fill="var(--icon-gold)"/><path d="m20 9 3.2 6.4 7 .9-5.1 4.9 1.2 6.8-6.3-3.4-6.3 3.4 1.2-6.8-5.1-4.9 7-.9z" fill="#fff2c5" opacity=".55"/></>,

  pin: <><path d="M20 4c-6 0-10 4-10 9 0 4 3 7 8 9l-1 10 3 4 3-4-1-10c5-2 8-5 8-9 0-5-4-9-10-9z" fill="var(--icon-front)"/><circle cx="20" cy="13" r="5" fill="var(--icon-gold)"/><path d="M17 13h6" stroke="#fff" strokeWidth="1.8" strokeLinecap="round"/></>,
  mute: <><path d="M5 16v8h7l9 7V9l-9 7z" fill="var(--icon-front)"/><path d="m26 15 8 10m0-10-8 10" stroke="var(--icon-gold)" strokeWidth="3.5" strokeLinecap="round"/><path d="M8 17h4l5-4" stroke="#fff" strokeOpacity=".65" strokeWidth="1.6" strokeLinecap="round" fill="none"/></>,
  check: <><circle cx="20" cy="20" r="16" fill="var(--icon-front)"/><circle cx="20" cy="20" r="12" fill="var(--icon-gold)"/><path d="m12.5 20.5 5 5 10-11" fill="none" stroke="#fff8df" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/><path d="M13 11c2-2 4-3 7-3" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.8" strokeLinecap="round"/></>,
  emoji: <><circle cx="20" cy="20" r="16" fill="var(--icon-gold)"/><circle cx="20" cy="20" r="12" fill="#dca83f"/><ellipse cx="14" cy="17" rx="1.8" ry="2.5" fill="#251a0b"/><ellipse cx="26" cy="17" rx="1.8" ry="2.5" fill="#251a0b"/><path d="M13 23c2 5 12 7 15 0" stroke="#251a0b" strokeWidth="2.2" strokeLinecap="round" fill="none"/><path d="M11 10c2-2 5-3 8-3" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" fill="none"/></>,
}

export function TikoraIcon3D({ name, size = 26, label, className = '' }: Props) {
  const id = useId().replace(/:/g, '')
  const icon = paths[name] ?? paths.sparkles
  return (
    <svg
      className={`tikora-3d-icon ${className}`}
      width={size}
      height={size}
      viewBox="0 0 40 40"
      role={label ? 'img' : 'presentation'}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient id={`${id}-front`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6a6a6a"/><stop offset=".22" stopColor="#242424"/><stop offset=".62" stopColor="#080808"/><stop offset="1" stopColor="#000000"/>
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff7d6"/><stop offset=".3" stopColor="#e7b94f"/><stop offset=".68" stopColor="#9b6818"/><stop offset="1" stopColor="#f7d987"/>
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffbe8"/><stop offset=".32" stopColor="#f4cf70"/><stop offset=".7" stopColor="#b77a1d"/><stop offset="1" stopColor="#fff0b4"/>
        </linearGradient>
        <filter id={`${id}-shadow`} x="-40%" y="-40%" width="180%" height="190%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="1.7" result="blur"/>
          <feOffset dy="2.2" result="offset"/>
          <feComponentTransfer><feFuncA type="linear" slope=".42"/></feComponentTransfer>
          <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
        </filter>
      </defs>
      <ellipse cx="20" cy="36" rx="12" ry="2.2" fill="#030713" opacity=".42"/>
      <g filter={`url(#${id}-shadow)`} style={{ '--icon-front': `url(#${id}-front)`, '--icon-shine': `url(#${id}-shine)`, '--icon-gold': `url(#${id}-gold)` } as CSSProperties}>
        {icon}
      </g>
    </svg>
  )
}
