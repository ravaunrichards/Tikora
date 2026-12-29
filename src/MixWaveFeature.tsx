import MixWaveWorkspace from '../modules/MixWave/src/MixWaveWorkspace'

type Props = {
  profile: { displayName: string; username: string; avatarUrl: string | null }
  onClose: () => void
}

export default function MixWaveFeature({ profile, onClose }: Props) {
  return <MixWaveWorkspace profile={profile} onClose={onClose} />
}
