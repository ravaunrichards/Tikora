import { multiGuestLayouts } from '../../data'
import type { TikoraLiveMode } from '../../lib/livekit'
import type { CoHostArrangement, LiveVideoQuality, RoomLayout } from './types'

export function arrangementFromDatabase(value: string | null | undefined): CoHostArrangement {
  return value === 'Trio' || value === 'Squad' || value === 'Team 2v2' ? value : 'Duo'
}

export function liveModeFromDatabase(value: string | null | undefined): TikoraLiveMode {
  return value === 'audio_only' || value === 'mobile_gaming' ? value : 'camera'
}

export function audienceFromDatabase(value: string | null | undefined): 'public' | 'followers' | 'private' {
  return value === 'public' || value === 'followers' ? value : 'private'
}

export function videoQualityFromDatabase(value: string | null | undefined): LiveVideoQuality {
  return value === 'Standard' || value === 'High' ? value : 'Auto'
}

export function layoutFromDatabase(value: string | null | undefined): RoomLayout {
  const normalized = (value ?? 'Fluid Grid').replace(/_/g, ' ').toLowerCase()
  return multiGuestLayouts.find((option) => option.name.toLowerCase() === normalized)?.name ?? 'Fluid Grid'
}
