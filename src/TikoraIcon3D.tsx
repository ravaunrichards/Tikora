import { useId, type CSSProperties, type ReactNode } from 'react'
import './tikora-icon-3d.css'

export type TikoraIconName =
  | 'home' | 'friends' | 'live' | 'rankings' | 'gift' | 'fan-club'
  | 'inbox' | 'profile' | 'more' | 'admin' | 'camera' | 'microphone'
  | 'gaming' | 'search' | 'settings' | 'shield' | 'video' | 'sparkles'

type Props = { name: TikoraIconName | string; size?: number; label?: string; className?: string }

const paths: Record<string, ReactNode> = {
  home: <><path d="M7 18.5 20 7.8l13 10.7v13.2H7z" fill="var(--icon-front)"/><path d="m20 7.8 13 10.7-4.2 3.4-8.8-7.2-8.8 7.2L7 18.5z" fill="var(--icon-shine)"/><path d="M17 31.7v-9h6v9" fill="#18213e"/><path d="M7 18.5 20 7.8l13 10.7" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></>,
  friends: <><circle cx="20" cy="12" r="6" fill="var(--icon-shine)"/><path d="M8 31c.6-6.2 4.7-9.4 12-9.4s11.4 3.2 12 9.4" fill="var(--icon-front)"/><circle cx="9" cy="15" r="4.2" fill="#59dbe8"/><path d="M2.8 29c.3-4.4 2.4-6.7 6.2-7.2" fill="none" stroke="#a9f6ff" strokeWidth="3" strokeLinecap="round"/><circle cx="31" cy="15" r="4.2" fill="#ff8bb7"/><path d="M37.2 29c-.3-4.4-2.4-6.7-6.2-7.2" fill="none" stroke="#ffd1e0" strokeWidth="3" strokeLinecap="round"/></>,
  live: <><rect x="5" y="7" width="30" height="25" rx="7" fill="var(--icon-front)"/><rect x="8" y="10" width="24" height="19" rx="4" fill="#17203b"/><path d="m17 14 9 5.5-9 5.5z" fill="#fff"/><circle cx="29" cy="10" r="4.2" fill="#ff4d86" stroke="#ffd8e6" strokeWidth="1.2"/></>,
  rankings: <><path d="M12 8h16v7c0 6-3.2 9.5-8 9.5S12 21 12 15z" fill="var(--icon-gold)"/><path d="M12 11H6v3c0 5 3.1 7 8 7M28 11h6v3c0 5-3.1 7-8 7" fill="none" stroke="#f8d98a" strokeWidth="3" strokeLinecap="round"/><path d="M20 24.5v5M14 32h12" stroke="#e4ad42" strokeWidth="3" strokeLinecap="round"/><path d="m20 10 1.6 3.3 3.7.5-2.7 2.6.6 3.7-3.2-1.8-3.2 1.8.6-3.7-2.7-2.6 3.7-.5z" fill="#fff2c5"/></>,
  gift: <><rect x="6" y="16" width="28" height="17" rx="3" fill="var(--icon-front)"/><path d="M6 16h28v6H6z" fill="var(--icon-shine)"/><path d="M18 16h4v17h-4z" fill="#fff0c5"/><path d="M20 16c-8-1-10-4-7-7 3-3 7 1 7 7Zm0 0c8-1 10-4 7-7-3-3-7 1-7 7Z" fill="var(--icon-gold)"/><path d="M8 17h24" stroke="#fff" strokeOpacity=".7" strokeWidth="1.5"/></>,
  'fan-club': <><path d="M20 32S5 23 5 13.5C5 6 14 4 20 11c6-7 15-5 15 2.5C35 23 20 32 20 32Z" fill="var(--icon-front)"/><path d="M10 13c.5-3 3.2-4.3 6-2.8" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round"/><path d="m20 14 1.4 3 3.3.5-2.4 2.3.6 3.3-2.9-1.6-2.9 1.6.6-3.3-2.4-2.3 3.3-.5z" fill="#fff0f5"/></>,
  inbox: <><path d="M7 9h26l3 20H4z" fill="var(--icon-front)"/><path d="M7 9h26l1 7H6z" fill="var(--icon-shine)"/><path d="M5 23h9l2.5 3h7l2.5-3h9l1 6H4z" fill="#18213e"/><path d="M11 14h18" stroke="#fff" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round"/></>,
  profile: <><circle cx="20" cy="13" r="7" fill="var(--icon-shine)"/><path d="M6 34c.7-8 5.3-12 14-12s13.3 4 14 12" fill="var(--icon-front)"/><path d="M15 11c1.2-2 3-3 5-3" stroke="#fff" strokeOpacity=".75" strokeWidth="2" strokeLinecap="round" fill="none"/></>,
  more: <><circle cx="9" cy="20" r="4.5" fill="var(--icon-front)"/><circle cx="20" cy="20" r="4.5" fill="var(--icon-shine)"/><circle cx="31" cy="20" r="4.5" fill="var(--icon-gold)"/></>,
  admin: <><path d="m20 4 14 7v10c0 8-5.7 13-14 15C11.7 34 6 29 6 21V11z" fill="var(--icon-front)"/><path d="m20 9 9 4.5v7c0 5-3.4 8.2-9 10.2-5.6-2-9-5.2-9-10.2v-7z" fill="#1b2443"/><path d="m20 13 2 4 4.5.7-3.2 3.1.8 4.5-4.1-2.2-4.1 2.2.8-4.5-3.2-3.1 4.5-.7z" fill="#fff"/></>,
  camera: <><rect x="5" y="11" width="30" height="21" rx="5" fill="var(--icon-front)"/><path d="m13 11 2-4h10l2 4" fill="var(--icon-shine)"/><circle cx="20" cy="21.5" r="7" fill="#1a2443" stroke="#c6faff" strokeWidth="2"/><circle cx="20" cy="21.5" r="3.5" fill="var(--icon-shine)"/></>,
  microphone: <><rect x="15" y="5" width="10" height="20" rx="5" fill="var(--icon-front)"/><path d="M9 18v2a11 11 0 0 0 22 0v-2" fill="none" stroke="#9cf4ff" strokeWidth="3" strokeLinecap="round"/><path d="M20 31v4m-6 0h12" stroke="#a9b6e4" strokeWidth="3" strokeLinecap="round"/><path d="M18 9v9" stroke="#fff" strokeOpacity=".8" strokeWidth="1.5" strokeLinecap="round"/></>,
  gaming: <><path d="M10 13h20c4 0 6 3 7 8l1 7c.5 4-3 6-6 3l-5-5H13l-5 5c-3 3-6.5 1-6-3l1-7c1-5 3-8 7-8Z" fill="var(--icon-front)"/><path d="M10 19v7m-3.5-3.5h7" stroke="#fff" strokeWidth="2.5" strokeLinecap="round"/><circle cx="28" cy="21" r="1.8" fill="#fff"/><circle cx="32" cy="25" r="1.8" fill="#fff"/></>,
  search: <><circle cx="17" cy="17" r="10" fill="var(--icon-front)"/><path d="m24 24 10 10" stroke="var(--icon-gold)" strokeWidth="6" strokeLinecap="round"/><path d="M12 14c1.5-3 4-4 7-3" stroke="#fff" strokeOpacity=".8" strokeWidth="2" strokeLinecap="round" fill="none"/></>,
  settings: <><path d="m17 4 6 0 1.2 4.2 3 1.7 4.1-1.2 3 5.2-3 3 .1 3.5 3 3-3 5.2-4.1-1.2-3 1.7L23 34h-6l-1.2-4.2-3-1.7-4.1 1.2-3-5.2 3-3-.1-3.5-3-3 3-5.2 4.1 1.2 3-1.7z" fill="var(--icon-front)"/><circle cx="20" cy="20" r="6" fill="#19213f" stroke="#d5e0ff" strokeWidth="2"/></>,
  shield: <><path d="m20 4 14 7v10c0 8-5.7 13-14 15C11.7 34 6 29 6 21V11z" fill="var(--icon-front)"/><path d="m13 20 5 5 10-11" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></>,
  video: <><rect x="4" y="9" width="25" height="23" rx="5" fill="var(--icon-front)"/><path d="m29 16 8-5v19l-8-5z" fill="var(--icon-shine)"/><path d="m14 15 8 5.5-8 5.5z" fill="#fff"/></>,
  sparkles: <><path d="m20 4 3.8 11.2L35 19l-11.2 3.8L20 34l-3.8-11.2L5 19l11.2-3.8z" fill="var(--icon-shine)"/><path d="m32 4 1.8 4.2L38 10l-4.2 1.8L32 16l-1.8-4.2L26 10l4.2-1.8z" fill="var(--icon-gold)"/></>,
}

export function TikoraIcon3D({ name, size = 26, label, className = '' }: Props) {
  const id = useId().replace(/:/g, '')
  const icon = paths[name] ?? paths.more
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
          <stop offset="0" stopColor="#b8fbff"/><stop offset=".38" stopColor="#54dbe9"/><stop offset="1" stopColor="#6265d9"/>
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff4fa"/><stop offset=".48" stopColor="#ff83b2"/><stop offset="1" stopColor="#a45bff"/>
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff1b6"/><stop offset=".5" stopColor="#ffc65d"/><stop offset="1" stopColor="#d77b2e"/>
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
