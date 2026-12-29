import type { SupabaseClient } from '@supabase/supabase-js'
import type { Room } from 'livekit-client'
import MixWaveWorkspace from '../modules/MixWave/src/MixWaveWorkspace'
import './mixwave-feature.css'

type Props = {
  profile: { displayName: string; username: string; avatarUrl: string | null }
  onClose: () => void
  supabase: SupabaseClient<any> | null
  userId: string
  liveRoom?: Room | null
  liveRoomCanPublish?: boolean
  onOpenLive?: () => void
}

// Keep the embedded DJ workspace on TIKORA’s existing authenticated LIVE room and permission state.
export default function MixWaveFeature({ profile, onClose, supabase, userId, liveRoom, liveRoomCanPublish, onOpenLive }: Props) {
  return <section className="tikora-mixwave-feature" role="region" aria-label="MixWave DJ performance, music library and chat workspace"><MixWaveWorkspace profile={profile} onClose={onClose} onOpenLive={onOpenLive} liveRoom={liveRoom} liveRoomCanPublish={liveRoomCanPublish} supabase={supabase ?? undefined} userId={userId} /></section>
}
