import type { SupabaseClient } from '@supabase/supabase-js'
import MixWaveWorkspace from '../modules/MixWave/src/MixWaveWorkspace'
import './mixwave-feature.css'

type Props = {
  profile: { displayName: string; username: string; avatarUrl: string | null }
  onClose: () => void
  supabase: SupabaseClient<any> | null
  userId: string
}

export default function MixWaveFeature({ profile, onClose, supabase, userId }: Props) {
  return <section className="tikora-mixwave-feature" role="region" aria-label="MixWave DJ performance, music library and chat workspace"><MixWaveWorkspace profile={profile} onClose={onClose} supabase={supabase ?? undefined} userId={userId} /></section>
}
