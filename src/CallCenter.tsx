import { useCallback, useEffect, useRef, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Room, RoomEvent, Track } from 'livekit-client'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'
import { playPreferredAudio, stopPreferredAudio } from './lib/audio-assets'
import { startTikoraCallRingtone, stopTikoraCallRingtone, unlockTikoraCallAudio } from './lib/call-ringtone'
import { enableTikoraCallPush, syncTikoraCallPushSubscription, isTikoraCallPushConfigured } from './lib/call-push'
import { getNativeTikoraCallAudioRoutes, restoreNativeTikoraCallAudioRoute, setNativeTikoraCallAudioRoute, supportsNativeTikoraCallAudio, type NativeCallAudioRoute, type NativeCallAudioRouteInfo } from './lib/native-call-audio'

type CallRow = {
  id: string
  caller_id: string
  callee_id: string
  call_type: 'audio' | 'video'
  status: 'ringing' | 'accepted' | 'declined' | 'ended' | 'missed'
  room_name: string
  created_at: string
}

type Props = {
  session: Session | null
  peerId: string
  peerName: string
  mutedPeerIds: string[]
  showControls: boolean
  autoDeclineCalls?: boolean
  autoDeclineMessage?: string
  announceCallerNames?: boolean
  callRequest?: { id: string; peerId: string; callType: 'audio' | 'video' } | null
  onCallRequestHandled?: (requestId: string) => void
}

const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(value)

export default function CallCenter({ session, peerId, peerName, mutedPeerIds, showControls, autoDeclineCalls = false, autoDeclineMessage = '', announceCallerNames = false, callRequest, onCallRequestHandled }: Props) {
  const [calls, setCalls] = useState<CallRow[]>([])
  const [names, setNames] = useState<Record<string, string>>({})
  const [avatars, setAvatars] = useState<Record<string, string | null>>({})
  const [historyOpen, setHistoryOpen] = useState(false)
  const [blockConfirmId, setBlockConfirmId] = useState<string | null>(null)
  const [historyActionError, setHistoryActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const [currentCall, setCurrentCall] = useState<CallRow | null>(null)
  const [peerConnected, setPeerConnected] = useState(false)
  const [callPushEnabled, setCallPushEnabled] = useState(false)
  const [callPushBusy, setCallPushBusy] = useState(false)
  const [callPushMessage, setCallPushMessage] = useState('')
  const [remoteVideoTrack, setRemoteVideoTrack] = useState<MediaStreamTrack | null>(null)
  const [remoteScreenTrack, setRemoteScreenTrack] = useState<MediaStreamTrack | null>(null)
  const [remoteAudioTrack, setRemoteAudioTrack] = useState<MediaStreamTrack | null>(null)
  const [localVideoTrack, setLocalVideoTrack] = useState<MediaStreamTrack | null>(null)
  const [muted, setMuted] = useState(false)
  const [cameraOff, setCameraOff] = useState(false)
  const [screenSharing, setScreenSharing] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [audioOutputDevices, setAudioOutputDevices] = useState<Array<{ deviceId: string; label: string }>>([])
  const [audioOutputId, setAudioOutputId] = useState('default')
  const [audioOutputSupported, setAudioOutputSupported] = useState(false)
  const [nativeAudioAvailable, setNativeAudioAvailable] = useState(false)
  const [nativeAudioRoutes, setNativeAudioRoutes] = useState<NativeCallAudioRouteInfo[]>([])
  const [nativeAudioRoute, setNativeAudioRoute] = useState<NativeCallAudioRoute>('auto')
  const [callError, setCallError] = useState('')
  const roomRef = useRef<Room | null>(null)
  const joinedCallRef = useRef<string | null>(null)
  const joiningRef = useRef(false)
  const handledCallRequestRef = useRef<string | null>(null)
  const ringingCallIdRef = useRef<string | null>(null)
  const announcedCallIdRef = useRef<string | null>(null)
  const autoDeclinedCallIdRef = useRef<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const screenVideoRef = useRef<HTMLVideoElement>(null)
  const localVideoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)

  const refreshCalls = useCallback(async () => {
    const client = supabase
    const userId = session?.user.id
    if (!client || !userId) {
      setCalls([])
      return
    }
    const { data, error } = await client.from('tikora_calls')
      .select('id, caller_id, callee_id, call_type, status, room_name, created_at')
      .or('caller_id.eq.' + userId + ',callee_id.eq.' + userId)
      .in('status', ['ringing', 'accepted', 'declined', 'ended', 'missed'])
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) {
      setCallError(error.message.includes('tikora_calls') ? 'Direct calls need migration 030 on the Tikora database.' : error.message)
      return
    }
    setCalls((data ?? []) as CallRow[])
  }, [session?.user.id])

  const leaveRoom = useCallback(async () => {
    const room = roomRef.current
    roomRef.current = null
    joinedCallRef.current = null
    joiningRef.current = false
    setRemoteVideoTrack(null)
    setRemoteScreenTrack(null)
    setRemoteAudioTrack(null)
    setLocalVideoTrack(null)
    setCurrentCall(null)
    setPeerConnected(false)
    setScreenSharing(false)
    stopTikoraCallRingtone()
    stopPreferredAudio()
    setMinimized(false)
    void restoreNativeTikoraCallAudioRoute().catch(() => undefined)
    if (room) {
      try { await room.disconnect() } catch { /* The room may already be disconnected. */ }
    }
  }, [])

  const joinCall = useCallback(async (call: CallRow) => {
    if (!supabase || !session || joiningRef.current || joinedCallRef.current === call.id) return
    const userId = session.user.id
    const isCaller = call.caller_id === userId
    if (call.status !== 'accepted' && !(isCaller && call.status === 'ringing')) return

    joiningRef.current = true
    setBusy(true)
    setPeerConnected(false)
    setCallError('')
    try {
      const { data, error } = await supabase.functions.invoke('livekit-token', {
        body: { callId: call.id, canPublish: true },
      })
      if (error) throw new Error(error.message)
      if (!data?.url || !data?.token) throw new Error('Tikora did not return a secure call token.')

      const room = new Room({ adaptiveStream: true, dynacast: true })
      room.on(RoomEvent.ParticipantConnected, () => setPeerConnected(true))
      room.on(RoomEvent.ParticipantDisconnected, () => setPeerConnected(room.remoteParticipants.size > 0))
      room.on(RoomEvent.Disconnected, () => setPeerConnected(false))
      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Video) {
          if (track.source === Track.Source.ScreenShare) setRemoteScreenTrack(track.mediaStreamTrack)
          else setRemoteVideoTrack(track.mediaStreamTrack)
        }
        if (track.kind === Track.Kind.Audio) setRemoteAudioTrack(track.mediaStreamTrack)
      })
      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        if (track.kind === Track.Kind.Video) {
          if (track.source === Track.Source.ScreenShare) setRemoteScreenTrack(null)
          else setRemoteVideoTrack(null)
        }
        if (track.kind === Track.Kind.Audio) setRemoteAudioTrack(null)
      })
      room.on(RoomEvent.LocalTrackUnpublished, (publication) => {
        if (publication.source === Track.Source.ScreenShare) setScreenSharing(false)
      })
      await room.connect(data.url, data.token)
      roomRef.current = room
      setPeerConnected(room.remoteParticipants.size > 0)
      await room.localParticipant.setMicrophoneEnabled(true)
      if (call.call_type === 'video') {
        await room.localParticipant.setCameraEnabled(true)
        const localPublication = [...room.localParticipant.videoTrackPublications.values()]
          .find((publication) => publication.source === Track.Source.Camera && publication.track)
        setLocalVideoTrack(localPublication?.track?.mediaStreamTrack ?? null)
      }
      if (supportsNativeTikoraCallAudio()) {
        try {
          await setNativeTikoraCallAudioRoute('auto')
        } catch {
          // Native route control is optional; the call itself must remain usable.
        }
      }
      joinedCallRef.current = call.id
      setCurrentCall(call)
      setMuted(false)
      setCameraOff(call.call_type !== 'video')
    } catch (error) {
      await leaveRoom()
      setCallError(error instanceof Error ? error.message : 'Tikora could not connect this call.')
    } finally {
      joiningRef.current = false
      setBusy(false)
    }
  }, [leaveRoom, session])

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onCallPushMessage = (event: MessageEvent) => {
      if (event.data?.type === 'TIKORA_INCOMING_CALL') void refreshCalls()
    }
    navigator.serviceWorker.addEventListener('message', onCallPushMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onCallPushMessage)
  }, [refreshCalls])

  useEffect(() => {
    if (!session || !supabase) {
      setCallPushEnabled(false)
      return
    }
    let cancelled = false
    void syncTikoraCallPushSubscription(supabase).then((enabled) => {
      if (!cancelled) setCallPushEnabled(enabled)
    }).catch(() => undefined)
    return () => { cancelled = true }
  }, [session?.user.id])

  useEffect(() => {
    const client = supabase
    const userId = session?.user.id
    if (!client || !userId) {
      setCalls([])
      return
    }
    let cancelled = false
    const channel = client.channel('tikora-call-center-' + userId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tikora_calls' }, () => {
        if (!cancelled) void refreshCalls()
      })
      .subscribe()
    void refreshCalls()
    return () => {
      cancelled = true
      void client.removeChannel(channel)
    }
  }, [refreshCalls, session?.user.id])

  useEffect(() => {
    if (!session || !calls.length) return
    const userId = session.user.id
    const mutedIncoming = calls.filter((call) =>
      call.callee_id === userId && call.status === 'ringing' && mutedPeerIds.includes(call.caller_id),
    )
    if (!mutedIncoming.length || !supabase) return
    void Promise.all(mutedIncoming.map((call) =>
      supabase!.rpc('respond_tikora_call', { p_call_id: call.id, p_action: 'decline' }),
    )).then(() => refreshCalls())
  }, [calls, mutedPeerIds, refreshCalls, session])

  useEffect(() => {
    if (!session) return
    const userId = session.user.id
    const accepted = calls.find((call) =>
      call.status === 'accepted' || (call.status === 'ringing' && call.caller_id === userId),
    )
    if (accepted) void joinCall(accepted)
  }, [calls, joinCall, session])

  useEffect(() => {
    const unlock = () => { void unlockTikoraCallAudio() }
    window.addEventListener('pointerdown', unlock, { once: true, capture: true })
    window.addEventListener('keydown', unlock, { once: true, capture: true })
    return () => {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
  }, [])

  useEffect(() => {
    const userId = session?.user.id
    const ringing = userId
      ? calls.find((call) => call.status === 'ringing' && (call.callee_id === userId || call.caller_id === userId))
      : undefined
    if (!ringing) {
      if (ringingCallIdRef.current) {
        stopPreferredAudio()
        stopTikoraCallRingtone()
      }
      ringingCallIdRef.current = null
      return
    }
    if (ringingCallIdRef.current === ringing.id) return
    ringingCallIdRef.current = ringing.id
    const category = ringing.call_type === 'video' ? 'video_call_ringtones' : 'ringtones'
    void playPreferredAudio(category).then((played) => {
      if (!played && ringingCallIdRef.current === ringing.id) {
        startTikoraCallRingtone(ringing.callee_id === userId ? 'incoming' : 'outgoing')
      }
    })
  }, [calls, session?.user.id])

  useEffect(() => {
    if (!currentCall) return
    const userId = session?.user.id
    const stillActive = calls.some((call) =>
      call.id === currentCall.id && (
        call.status === 'accepted' || (call.status === 'ringing' && call.caller_id === userId)
      ),
    )
    if (!stillActive) void leaveRoom()
  }, [calls, currentCall, leaveRoom, session?.user.id])

  useEffect(() => {
    if (!session) return
    const staleCalls = calls.filter((call) =>
      call.status === 'ringing' && Date.now() - new Date(call.created_at).getTime() >= 45_000,
    )
    const client = supabase
    if (!staleCalls.length || !client) return
    let cancelled = false
    void Promise.all(staleCalls.map((call) =>
      client.rpc('expire_tikora_call', { p_call_id: call.id }),
    )).then(() => {
      for (const call of staleCalls) void client.functions.invoke('call-push', { body: { action: 'cancel', callId: call.id } })
      if (!cancelled) void refreshCalls()
    }).catch((error) => {
      if (!cancelled) setCallError(error instanceof Error ? error.message : 'Missed-call status could not be updated.')
    })
    return () => { cancelled = true }
  }, [calls, refreshCalls, session])

  useEffect(() => {
    const video = videoRef.current
    if (video && remoteVideoTrack) {
      video.srcObject = new MediaStream([remoteVideoTrack])
      void video.play().catch(() => undefined)
    } else if (video) video.srcObject = null
  }, [remoteVideoTrack, currentCall])

  useEffect(() => {
    const video = screenVideoRef.current
    if (video && remoteScreenTrack) {
      video.srcObject = new MediaStream([remoteScreenTrack])
      void video.play().catch(() => undefined)
    } else if (video) video.srcObject = null
  }, [remoteScreenTrack, currentCall])

  useEffect(() => {
    const video = localVideoRef.current
    if (video && localVideoTrack) {
      video.srcObject = new MediaStream([localVideoTrack])
      void video.play().catch(() => undefined)
    } else if (video) video.srcObject = null
  }, [localVideoTrack, currentCall])

  useEffect(() => {
    const audio = audioRef.current
    if (audio && remoteAudioTrack) {
      audio.srcObject = new MediaStream([remoteAudioTrack])
      void audio.play().catch(() => undefined)
    } else if (audio) audio.srcObject = null
  }, [remoteAudioTrack, currentCall])

  useEffect(() => {
    if (!currentCall || !navigator.mediaDevices?.enumerateDevices) {
      setAudioOutputDevices([])
      setAudioOutputSupported(false)
      setAudioOutputId('default')
      return
    }
    setAudioOutputSupported(Boolean(roomRef.current))
    let cancelled = false
    void navigator.mediaDevices.enumerateDevices().then((devices) => {
      if (cancelled) return
      const outputs = devices.filter((device) => device.kind === 'audiooutput')
      setAudioOutputDevices(outputs.map((device, index) => ({
        deviceId: device.deviceId,
        label: device.label || (device.deviceId === 'default' ? 'System default' : `Audio output ${index + 1}`),
      })))
    }).catch(() => setAudioOutputDevices([]))
    return () => { cancelled = true }
  }, [currentCall])

  useEffect(() => {
    if (!currentCall || !supportsNativeTikoraCallAudio()) {
      setNativeAudioAvailable(false)
      setNativeAudioRoutes([])
      setNativeAudioRoute('auto')
      return
    }
    let cancelled = false
    void getNativeTikoraCallAudioRoutes().then((result) => {
      if (cancelled) return
      setNativeAudioAvailable(true)
      setNativeAudioRoutes(result.routes)
      setNativeAudioRoute(result.activeRoute)
    }).catch(() => {
      if (!cancelled) {
        setNativeAudioAvailable(false)
        setNativeAudioRoutes([])
      }
    })
    return () => { cancelled = true }
  }, [currentCall])

  const selectNativeAudioRoute = async (route: NativeCallAudioRoute) => {
    try {
      const result = await setNativeTikoraCallAudioRoute(route)
      setNativeAudioRoute(result.route)
      setCallError('')
      const refreshed = await getNativeTikoraCallAudioRoutes()
      setNativeAudioRoutes(refreshed.routes)
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'Android could not change the call audio route.')
    }
  }

  const selectAudioOutput = async (deviceId: string) => {
    const room = roomRef.current
    if (!room) return
    try {
      const switched = await room.switchActiveDevice('audiooutput', deviceId)
      if (switched) {
        setAudioOutputId(deviceId)
        setCallError('')
      } else {
        setCallError('This audio output is not available in the current device or browser.')
      }
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'This audio output could not be selected.')
    }
  }

  useEffect(() => () => {
    stopPreferredAudio()
    ringingCallIdRef.current = null
    const room = roomRef.current
    roomRef.current = null
    if (room) void room.disconnect()
    void restoreNativeTikoraCallAudioRoute().catch(() => undefined)
  }, [])

  const startCall = useCallback(async (callType: 'audio' | 'video', targetPeerId = peerId) => {
    if (!supabase || !session || !isUuid(targetPeerId) || busy) return
    void unlockTikoraCallAudio()
    setBusy(true)
    setCallError('')
    try {
      const { data, error } = await supabase.rpc('start_tikora_call', {
        p_callee_id: targetPeerId,
        p_call_type: callType,
      })
      if (error) throw error
      if (typeof data !== 'string') throw new Error('Tikora did not confirm the call request.')
      const { data: createdCall, error: lookupError } = await supabase.from('tikora_calls')
        .select('status').eq('id', data).maybeSingle()
      if (lookupError) throw lookupError
      if (createdCall?.status === 'missed') {
        setCallError('This creator has muted incoming calls from you.')
        return
      }
      void supabase.functions.invoke('call-push', { body: { action: 'dispatch', callId: data } })
        .then(({ error: pushError }) => { if (pushError) console.warn('[Tikora calls] Background push could not be dispatched:', pushError.message) })
      await refreshCalls()
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'The call could not be started.')
    } finally {
      setBusy(false)
    }
  }, [busy, peerId, refreshCalls, session])

  useEffect(() => {
    if (!callRequest) {
      handledCallRequestRef.current = null
      return
    }
    if (!showControls || !session || callRequest.peerId !== peerId || handledCallRequestRef.current === callRequest.id) return
    handledCallRequestRef.current = callRequest.id
    void startCall(callRequest.callType).finally(() => onCallRequestHandled?.(callRequest.id))
  }, [callRequest, onCallRequestHandled, peerId, session, showControls, startCall])

  const enableCallAlerts = async () => {
    if (!supabase || callPushBusy) return
    setCallPushBusy(true)
    setCallPushMessage('')
    try {
      await enableTikoraCallPush(supabase)
      setCallPushEnabled(true)
      setCallPushMessage('Background call alerts are enabled on this device.')
    } catch (error) {
      setCallPushMessage(error instanceof Error ? error.message : 'Call alerts could not be enabled on this device.')
    } finally {
      setCallPushBusy(false)
    }
  }

  const respond = async (call: CallRow, action: 'accept' | 'decline', declineMessage?: string) => {
    if (!supabase || busy) return
    setBusy(true)
    setCallError('')
    try {
      const { error } = declineMessage
        ? await supabase.rpc('respond_tikora_call_with_message', {
            p_call_id: call.id,
            p_action: action,
            p_decline_message: declineMessage,
          })
        : await supabase.rpc('respond_tikora_call', {
            p_call_id: call.id,
            p_action: action,
          })
      if (error) throw error
      void supabase.functions.invoke('call-push', { body: { action: 'cancel', callId: call.id } })
      await refreshCalls()
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'The call could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  const endCall = async (call = currentCall) => {
    if (!supabase || !call) return
    setBusy(true)
    try {
      const { error } = await supabase.rpc('end_tikora_call', { p_call_id: call.id })
      if (error) throw error
      void supabase.functions.invoke('call-push', { body: { action: 'cancel', callId: call.id } })
      await leaveRoom()
      await refreshCalls()
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'The call could not be ended.')
    } finally {
      setBusy(false)
    }
  }

  const blockCaller = async (blockedUserId: string) => {
    if (!supabase || busy || !isUuid(blockedUserId)) return
    setBusy(true)
    setHistoryActionError('')
    try {
      const { error } = await supabase.rpc('block_tikora_user', { p_blocked_id: blockedUserId })
      if (error) throw error
      setBlockConfirmId(null)
      setHistoryActionError('This account is blocked. Future calls and direct messages between you will be restricted.')
      await refreshCalls()
    } catch (error) {
      setHistoryActionError(error instanceof Error ? error.message : 'This account could not be blocked.')
    } finally {
      setBusy(false)
    }
  }

  const toggleMicrophone = async () => {
    const room = roomRef.current
    if (!room) return
    try {
      await room.localParticipant.setMicrophoneEnabled(muted)
      setMuted(!muted)
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'Microphone control failed.')
    }
  }

  const toggleCamera = async () => {
    const room = roomRef.current
    if (!room) return
    try {
      await room.localParticipant.setCameraEnabled(cameraOff)
      setCameraOff(!cameraOff)
      const publication = [...room.localParticipant.videoTrackPublications.values()]
        .find((item) => item.source === Track.Source.Camera && item.track)
      setLocalVideoTrack(publication?.track?.mediaStreamTrack ?? null)
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'Camera control failed.')
    }
  }

  const switchCamera = async () => {
    const room = roomRef.current
    if (!room || !navigator.mediaDevices?.enumerateDevices) return
    try {
      const inputs = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput')
      const currentPublication = [...room.localParticipant.videoTrackPublications.values()]
        .find((item) => item.source === Track.Source.Camera && item.track)
      const currentTrack = currentPublication?.track
      if (!currentTrack) throw new Error('The current camera track is unavailable.')
      if (inputs.length >= 2) {
        const activeId = currentTrack.mediaStreamTrack.getSettings().deviceId
        const activeIndex = inputs.findIndex((device) => device.deviceId === activeId)
        const nextDevice = inputs[(activeIndex + 1 + inputs.length) % inputs.length]
        await room.switchActiveDevice('videoinput', nextDevice.deviceId)
      } else {
        const facingMode = currentTrack.mediaStreamTrack.getSettings().facingMode
        await currentTrack.restartTrack({ facingMode: facingMode === 'environment' ? 'user' : 'environment' })
      }
      const refreshedPublication = [...room.localParticipant.videoTrackPublications.values()]
        .find((item) => item.source === Track.Source.Camera && item.track)
      setLocalVideoTrack(refreshedPublication?.track?.mediaStreamTrack ?? null)
      setCallError('')
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'Camera switching is not available on this device.')
    }
  }

  const toggleScreenShare = async () => {
    const room = roomRef.current
    if (!room) return
    try {
      const nextEnabled = !screenSharing
      const publication = await room.localParticipant.setScreenShareEnabled(nextEnabled)
      if (nextEnabled && !publication && !room.localParticipant.isScreenShareEnabled) {
        throw new Error('Screen sharing was cancelled or is not supported by this device.')
      }
      setScreenSharing(room.localParticipant.isScreenShareEnabled)
      setCallError('')
    } catch (error) {
      setCallError(error instanceof Error ? error.message : 'Screen sharing is not available in this app environment.')
    }
  }

  const userId = session?.user.id
  const incomingCall = calls.find((call) => call.callee_id === userId && call.status === 'ringing')
  const outgoingCall = calls.find((call) => call.caller_id === userId && call.status === 'ringing')
  const peerForCall = currentCall
    ? (currentCall.caller_id === userId ? currentCall.callee_id : currentCall.caller_id)
    : incomingCall?.caller_id ?? outgoingCall?.callee_id
  const displayName = peerForCall ? names[peerForCall] ?? (peerForCall === peerId ? peerName : 'Tikora creator') : peerName
  const recentHistory = calls.filter((call) => !['ringing', 'accepted'].includes(call.status)).slice(0, 30)
  const quickDeclineMessages = ['I can’t talk right now.', 'I’ll call you back shortly.', 'Please send me a message.']

  useEffect(() => {
    if (!autoDeclineCalls || !incomingCall || busy) return
    if (autoDeclinedCallIdRef.current === incomingCall.id) return
    autoDeclinedCallIdRef.current = incomingCall.id
    const message = autoDeclineMessage.trim()
    void respond(incomingCall, 'decline', message || 'I cannot take a call right now.')
  }, [autoDeclineCalls, autoDeclineMessage, incomingCall?.id, busy])


  useEffect(() => {
    const client = supabase
    const ids = [...new Set(calls.flatMap((call) => [call.caller_id, call.callee_id]).filter((id) => id !== session?.user.id))]
    if (!client || !ids.length) return
    let cancelled = false
    void client.from('profiles').select('id, display_name, avatar_url').in('id', ids).then(({ data }) => {
      if (!cancelled && data) {
        setNames(Object.fromEntries(data.map((profile) => [profile.id, profile.display_name])))
        setAvatars(Object.fromEntries(data.map((profile) => [profile.id, profile.avatar_url ?? null])))
      }
    })
    return () => { cancelled = true }
  }, [calls, session?.user.id])

  useEffect(() => {
    if (!announceCallerNames || !incomingCall || typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') return
    if (announcedCallIdRef.current === incomingCall.id) return
    const callerName = names[incomingCall.caller_id] ?? (incomingCall.caller_id === peerId ? peerName : '')
    if (!callerName || callerName === 'Tikora creator') return
    announcedCallIdRef.current = incomingCall.id
    const spokenCallType = incomingCall.call_type === 'video' ? 'video call' : 'voice call'
    const announcement = new SpeechSynthesisUtterance('Incoming ' + spokenCallType + ' from ' + callerName)
    announcement.lang = navigator.language || 'en'
    announcement.rate = 0.96
    window.speechSynthesis.speak(announcement)
  }, [announceCallerNames, incomingCall?.id, incomingCall?.caller_id, incomingCall?.call_type, names, peerId, peerName])

  return (
    <>
      {(incomingCall || outgoingCall || currentCall) && minimized ? (
        <div className="tikora-call-minimized" role="status" aria-label="Minimized Tikora call">
          <button type="button" className="tikora-call-minimized-info" onClick={() => setMinimized(false)}>
            <span className="tikora-call-minimized-avatar" aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</span>
            <span><strong>{displayName}</strong><small>{currentCall ? 'Call in progress · Tap to expand' : incomingCall ? 'Incoming call · Tap to answer' : 'Calling · Tap to expand'}</small></span>
          </button>
          {incomingCall && <button type="button" className="button button-primary" disabled={busy} onClick={() => void respond(incomingCall, 'accept')}>Answer</button>}
          {incomingCall && <button type="button" className="button button-soft" disabled={busy} onClick={() => void respond(incomingCall, 'decline')}>Decline</button>}
          {outgoingCall && <button type="button" className="button button-danger" disabled={busy} onClick={() => void endCall(outgoingCall)}>Cancel</button>}
          {currentCall && <button type="button" className="button button-danger" disabled={busy} onClick={() => void endCall()}>End</button>}
          <button type="button" className="tikora-call-expand" aria-label="Expand call" onClick={() => setMinimized(false)}>↗</button>
        </div>
      ) : (incomingCall || outgoingCall || currentCall) && (
        <div className="tikora-call-backdrop" role="dialog" aria-modal="true" aria-label="Tikora call">
          <section className="tikora-call-card">
            <div className="tikora-call-heading">
              <span className="eyebrow">{currentCall ? (peerConnected ? 'CONNECTED' : outgoingCall ? 'RINGING' : 'CONNECTING') : incomingCall ? 'INCOMING CALL' : 'CALLING'}</span>
              <div className="tikora-call-identity">
                {peerForCall && avatars[peerForCall] ? <img src={avatars[peerForCall] ?? undefined} alt="" /> : <span className="tikora-call-identity-fallback">{displayName.slice(0, 1).toUpperCase()}</span>}
                <div><strong>{displayName}</strong><span>{currentCall?.call_type === 'video' || incomingCall?.call_type === 'video' || outgoingCall?.call_type === 'video' ? 'Video call' : 'Audio call'}</span></div>
              </div>
              <button type="button" className="tikora-call-minimize" aria-label="Minimize call" onClick={() => setMinimized(true)}>−</button>
            </div>
            {currentCall && !peerConnected && <p className="tikora-call-waiting">{outgoingCall ? 'Ringing — waiting for the other person to answer…' : 'Connecting to the other person…'}</p>}
            {currentCall && (currentCall.call_type === 'video' || remoteScreenTrack || remoteVideoTrack) && (
              <div className={remoteScreenTrack ? 'tikora-call-video has-shared-screen' : 'tikora-call-video'}>
                {remoteScreenTrack && <video className="tikora-call-shared-screen" ref={screenVideoRef} autoPlay playsInline />}
                {remoteVideoTrack && <video className={remoteScreenTrack ? 'tikora-call-remote-camera' : undefined} ref={videoRef} autoPlay playsInline />}
                {localVideoTrack && <video className="tikora-call-local-video" ref={localVideoRef} autoPlay playsInline muted />}
                {!remoteVideoTrack && !remoteScreenTrack && <span>Waiting for the other camera…</span>}
              </div>
            )}
            <audio ref={audioRef} autoPlay />
            {incomingCall && !currentCall && (
              <div className="tikora-call-actions">
                <button type="button" className="button button-primary" disabled={busy} onClick={() => void respond(incomingCall, 'accept')}>Answer</button>
                <button type="button" className="button button-soft" disabled={busy} onClick={() => void respond(incomingCall, 'decline')}>Decline</button>
              </div>
            )}
            {incomingCall && !currentCall && <div className="tikora-call-quick-decline">
              <span>Quick decline</span>
              {quickDeclineMessages.map((message) => <button key={message} type="button" disabled={busy} onClick={() => void respond(incomingCall, 'decline', message)}>{message}</button>)}
            </div>}
            {outgoingCall && !currentCall && <div className="tikora-call-actions"><p className="tikora-call-waiting">Waiting for {displayName} to answer…</p><button type="button" className="button button-danger" disabled={busy} onClick={() => void endCall(outgoingCall)}>Cancel call</button></div>}
            {currentCall && (
              <div className="tikora-call-actions">
                <button type="button" className={muted ? 'button button-soft' : 'button button-outline'} onClick={() => void toggleMicrophone()}>{muted ? 'Unmute microphone' : 'Mute microphone'}</button>
                {currentCall.call_type === 'video' && <button type="button" className="button button-outline" onClick={() => void toggleCamera()}>{cameraOff ? 'Turn camera on' : 'Turn camera off'}</button>}
                {currentCall.call_type === 'video' && !cameraOff && <button type="button" className="button button-outline" onClick={() => void switchCamera()}>Switch camera</button>}
                <button type="button" className={screenSharing ? 'button button-soft' : 'button button-outline'} onClick={() => void toggleScreenShare()}>{screenSharing ? 'Stop screen share' : 'Share screen'}</button>
                {nativeAudioAvailable && nativeAudioRoutes.length > 0 && <div className="tikora-call-audio-routes" aria-label="Call audio output"><span>Audio output</span><div>{nativeAudioRoutes.map((route) => <button key={route.id} type="button" className={nativeAudioRoute === route.id ? 'active' : ''} aria-pressed={nativeAudioRoute === route.id} disabled={busy} onClick={() => void selectNativeAudioRoute(route.id)}>{route.label}</button>)}</div></div>}{!nativeAudioAvailable && audioOutputSupported && audioOutputDevices.length > 0 && <label className="tikora-call-audio-route">Audio output<select value={audioOutputId} onChange={(event) => void selectAudioOutput(event.target.value)}>{audioOutputDevices.map((device) => <option key={device.deviceId || 'default'} value={device.deviceId}>{device.label}</option>)}</select></label>}
                <button type="button" className="button button-danger" disabled={busy} onClick={() => void endCall()}>End call</button>
              </div>
            )}
            {callError && <p className="tikora-call-error" role="alert">{callError}</p>}
            {busy && <p className="tikora-call-waiting">Connecting…</p>}
          </section>
        </div>
      )}
      {showControls && !incomingCall && !outgoingCall && !currentCall && <>
        {session && isTikoraCallPushConfigured() && <button type="button" className="tikora-call-history-launcher" disabled={callPushBusy || callPushEnabled} onClick={() => void enableCallAlerts()}>{callPushBusy ? 'Enabling call alerts…' : callPushEnabled ? 'Call alerts enabled' : 'Enable background call alerts'}</button>}
        {callPushMessage && <p className="tikora-call-toast" role="status">{callPushMessage}</p>}
        <button type="button" className="tikora-call-history-launcher" onClick={() => { setHistoryOpen((value) => !value); setHistoryActionError('') }} aria-expanded={historyOpen}>
          <span aria-hidden="true">◷</span> {historyOpen ? 'Close recent calls' : 'Recent calls'}
          {recentHistory.length > 0 && <small>{recentHistory.length > 30 ? '30+' : recentHistory.length}</small>}
        </button>
        {historyOpen && <section className="tikora-call-history-panel" aria-label="Recent calls">
          <header><div><span className="eyebrow">PHONE · HISTORY</span><strong>Recent calls</strong><small>Calls made and received on this Tikora account.</small></div><button type="button" aria-label="Close recent calls" onClick={() => setHistoryOpen(false)}>×</button></header>
          {recentHistory.length === 0 ? <p className="tikora-call-history-empty">Your recent calls will appear here.</p> : <div className="tikora-call-history-list">
            {recentHistory.map((call) => {
              const isOutgoing = call.caller_id === userId
              const otherId = isOutgoing ? call.callee_id : call.caller_id
              const otherName = names[otherId] ?? 'Tikora user'
              const statusLabel = call.status === 'missed' ? (isOutgoing ? 'No answer' : 'Missed call') : call.status === 'declined' ? (isOutgoing ? 'Declined' : 'You declined') : 'Ended'
              return <article key={call.id} className="tikora-call-history-row">
                <div className="tikora-call-history-avatar" aria-hidden="true">{otherName.slice(0, 1).toUpperCase()}</div>
                <div className="tikora-call-history-details"><strong>{otherName}</strong><span>{isOutgoing ? 'Outgoing' : 'Incoming'} · {call.call_type === 'video' ? 'Video' : 'Voice'} · {statusLabel}</span><time dateTime={call.created_at}>{new Date(call.created_at).toLocaleString()}</time></div>
                <button type="button" className="tikora-call-history-call" disabled={busy} aria-label={'Call ' + otherName + ' back'} title="Call back" onClick={() => void startCall(call.call_type, otherId)}>↗</button>
                <button type="button" className="tikora-call-history-block" disabled={busy} onClick={() => setBlockConfirmId((current) => current === call.id ? null : call.id)}>Block</button>
                {blockConfirmId === call.id && <div className="tikora-call-history-confirm"><strong>Block {otherName}?</strong><span>This also restricts direct messages and ends active calls.</span><div><button type="button" disabled={busy} onClick={() => setBlockConfirmId(null)}>Cancel</button><button type="button" className="button button-danger" disabled={busy} onClick={() => void blockCaller(otherId)}>Block account</button></div></div>}
              </article>
            })}
          </div>}
          {historyActionError && <p className="tikora-call-history-feedback" role="status">{historyActionError}</p>}
        </section>}
      </>}
      {showControls && isUuid(peerId) && callError && !incomingCall && !outgoingCall && !currentCall && (
        <div className="tikora-call-toast" role="status">
          <span>{callError}</span><button type="button" onClick={() => setCallError('')}>Dismiss</button>
        </div>
      )}
    </>
  )
}
