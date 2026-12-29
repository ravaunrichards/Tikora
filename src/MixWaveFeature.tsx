import MixWaveWorkspace from '../modules/MixWave/src/MixWaveWorkspace'
import './mixwave-feature.css'

type Props = {
  profile: { displayName: string; username: string; avatarUrl: string | null }
  onClose: () => void
}

export default function MixWaveFeature({ profile, onClose }: Props) {
  return <MixWaveWorkspace profile={profile} onClose={onClose} />
}
