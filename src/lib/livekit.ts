import { Room } from 'livekit-client'
import { supabase } from './supabase'

export type LiveJoinOptions = {
  roomName: string
  canPublish?: boolean
}

export async function connectToTikoraRoom({ roomName, canPublish = false }: LiveJoinOptions): Promise<Room> {
  if (!supabase) {
    throw new Error('Connect Supabase in .env.local before joining a realtime room.')
  }

  const { data, error } = await supabase.functions.invoke('livekit-token', {
    body: { roomName, canPublish },
  })

  if (error) throw new Error(error.message)
  if (!data?.token || !data?.url) {
    throw new Error('The livekit-token function did not return a room token and server URL.')
  }

  const room = new Room({
    adaptiveStream: true,
    dynacast: true,
  })

  await room.connect(data.url, data.token)
  return room
}