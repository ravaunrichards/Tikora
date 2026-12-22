import { RoomServiceClient } from 'npm:livekit-server-sdk@2.21.0'
import { isPlaceholderCredential } from './provider-config.ts'

export type LiveKitProviderConfig = {
  /** Browser/media endpoint. Always WSS in production. */
  url: string
  /** Server SDK endpoint. Always HTTPS in production. */
  httpUrl: string
  apiKey: string
  apiSecret: string
}

export function liveKitHttpUrl(value: string): string {
  let endpoint: URL
  try { endpoint = new URL(value.trim()) }
  catch { throw new Error('LIVEKIT_URL is not a valid URL.') }
  if (endpoint.protocol === 'wss:') endpoint.protocol = 'https:'
  else if (endpoint.protocol === 'ws:') endpoint.protocol = 'http:'
  if (endpoint.protocol !== 'https:' && endpoint.hostname !== 'localhost') {
    throw new Error('LIVEKIT_URL must use a secure wss:// or https:// endpoint.')
  }
  return endpoint.toString().replace(/\\/$/, '')
}

export function liveKitWebSocketUrl(value: string): string {
  let endpoint: URL
  try { endpoint = new URL(value.trim()) }
  catch { throw new Error('LIVEKIT_URL is not a valid URL.') }
  if (endpoint.protocol === 'https:') endpoint.protocol = 'wss:'
  else if (endpoint.protocol === 'http:') endpoint.protocol = 'ws:'
  if (endpoint.protocol !== 'wss:' && endpoint.protocol !== 'ws:') {
    throw new Error('LIVEKIT_URL must use wss:// (or ws:// for local development).')
  }
  return endpoint.toString().replace(/\\/$/, '')
}

/** Read the one canonical LiveKit credential set shared by Tikora features. */
export function getLiveKitProviderConfig(): LiveKitProviderConfig {
  const rawUrl = Deno.env.get('LIVEKIT_URL') ?? ''
  const apiKey = Deno.env.get('LIVEKIT_API_KEY') ?? ''
  const apiSecret = Deno.env.get('LIVEKIT_API_SECRET') ?? ''
  if (!rawUrl || isPlaceholderCredential(apiKey) || isPlaceholderCredential(apiSecret)) {
    throw new Error('LiveKit is not fully configured. Set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET for the same LiveKit project.')
  }
  return {
    url: liveKitWebSocketUrl(rawUrl),
    httpUrl: liveKitHttpUrl(rawUrl),
    apiKey,
    apiSecret,
  }
}

/** Create an isolated SDK client using the shared provider configuration. */
export function createLiveKitRoomService(config: LiveKitProviderConfig): RoomServiceClient {
  return new RoomServiceClient(config.httpUrl, config.apiKey, config.apiSecret)
}
