import { multiGuestLayouts } from '../../data'
import type { GuestLayoutSettings, RoomLayout } from './types'

export const defaultGuestLayoutSettings = Object.fromEntries(multiGuestLayouts.map((item) => [item.name, {
  seatCapacity: item.slots, seatsLocked: false, showParticipantNames: true, circularAudioSeats: true,
}])) as Record<RoomLayout, GuestLayoutSettings>
export function mergeGuestLayoutSettings(value: unknown): Record<RoomLayout, GuestLayoutSettings> {
  const merged = { ...defaultGuestLayoutSettings }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return merged
  const source = value as Record<string, unknown>
  for (const item of multiGuestLayouts) {
    const candidate = source[item.name]
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) continue
    const settings = candidate as Record<string, unknown>
    const maxSeats = item.slots
    merged[item.name] = {
      seatCapacity: typeof settings.seatCapacity === 'number' && Number.isInteger(settings.seatCapacity)
        ? Math.max(1, Math.min(maxSeats, settings.seatCapacity)) : merged[item.name].seatCapacity,
      seatsLocked: typeof settings.seatsLocked === 'boolean' ? settings.seatsLocked : merged[item.name].seatsLocked,
      showParticipantNames: typeof settings.showParticipantNames === 'boolean' ? settings.showParticipantNames : merged[item.name].showParticipantNames,
      circularAudioSeats: typeof settings.circularAudioSeats === 'boolean' ? settings.circularAudioSeats : merged[item.name].circularAudioSeats,
    }
  }
  return merged
}

export function guestSeatCapacityForLayout(layout: RoomLayout, settings: Record<RoomLayout, GuestLayoutSettings>, globalLimit: number): number {
  const layoutMaximum = multiGuestLayouts.find((item) => item.name === layout)?.slots ?? 1
  const configuredCapacity = settings[layout]?.seatCapacity ?? layoutMaximum
  return Math.max(1, Math.min(layoutMaximum, globalLimit, configuredCapacity))
}
