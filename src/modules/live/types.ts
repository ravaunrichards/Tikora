import { multiGuestLayouts } from '../../data'
import type { TikoraVideoQuality } from '../../lib/livekit'

export type RoomLayout = (typeof multiGuestLayouts)[number]['name']
export type LiveVideoQuality = TikoraVideoQuality
export type CoHostArrangement = 'Duo' | 'Trio' | 'Squad' | 'Team 2v2'
export type GuestLayoutSettings = {
  seatCapacity: number
  seatsLocked: boolean
  showParticipantNames: boolean
  circularAudioSeats: boolean
}
