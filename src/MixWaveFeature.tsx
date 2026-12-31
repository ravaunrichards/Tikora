import type { SupabaseClient } from '@supabase/supabase-js'
import { Capacitor, registerPlugin } from '@capacitor/core'

type TikoraMusicLibraryBridge = {
  pickMusicFolder: () => Promise<{ id: string; name: string; addedAt: number; permission: 'granted' }>
  listMusicFiles: () => Promise<{
    folders: Array<{ id: string; name: string; addedAt: number; permission: 'granted' | 'prompt' | 'denied' | 'unsupported' }>
    tracks: Array<{ id: string; folderId: string; folderName: string; relativePath: string; name: string; type: string; size: number; lastModified: number; duration: number; artist?: string; album?: string; contentUri: string }>
    issues: Array<string | { message?: string; path?: string }>
  }>
  removeMusicFolder: (options: { folderId: string }) => Promise<{ removed: boolean }>
  convertFileSrc: (uri: string) => string
}

declare global {
  interface Window {
    TikoraMusicLibrary?: TikoraMusicLibraryBridge
  }
}

const nativeMusicLibrary = registerPlugin<Omit<TikoraMusicLibraryBridge, 'convertFileSrc'>>('TikoraMusicLibrary')
if (typeof window !== 'undefined' && Capacitor.getPlatform() === 'android') {
  window.TikoraMusicLibrary = {
    pickMusicFolder: () => nativeMusicLibrary.pickMusicFolder(),
    listMusicFiles: () => nativeMusicLibrary.listMusicFiles(),
    removeMusicFolder: options => nativeMusicLibrary.removeMusicFolder(options),
    convertFileSrc: uri => Capacitor.convertFileSrc(uri),
  }
}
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
