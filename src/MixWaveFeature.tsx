import MixWaveWorkspace from '../modules/MixWave/src/MixWaveWorkspace'
import './mixwave-feature.css'

type Props = {
  profile: { displayName: string; username: string; avatarUrl: string | null }
  onClose: () => void
}

export default function MixWaveFeature({ profile, onClose }: Props) {
  return <section className="tikora-mixwave-feature" role="region" aria-label="MixWave DJ performance and music workspace"><MixWaveWorkspace profile={profile} onClose={onClose} /></section>
}
