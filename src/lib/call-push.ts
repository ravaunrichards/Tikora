import type { SupabaseClient } from '@supabase/supabase-js'
import {
  deleteNativeTikoraCallPushToken,
  getNativeTikoraCallPushToken,
  registerNativeTikoraCallPush,
  supportsNativeTikoraCallPush,
} from './native-call-push'

const vapidPublicKey = (import.meta.env.VITE_TIKORA_VAPID_PUBLIC_KEY as string | undefined)?.trim() ?? ''

export function isTikoraCallPushConfigured() {
  if (supportsNativeTikoraCallPush()) return true
  return Boolean(vapidPublicKey) && typeof window !== 'undefined' &&
    'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

function applicationServerKey(value: string) {
  const padding = '='.repeat((4 - value.length % 4) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  return Uint8Array.from(raw, (character) => character.charCodeAt(0))
}

async function registerAndroidDevice(supabase: SupabaseClient, requestPermission: boolean) {
  const registration = requestPermission
    ? await registerNativeTikoraCallPush()
    : await getNativeTikoraCallPushToken()
  if (!registration.token) return false
  if (!requestPermission && !registration.notificationsEnabled) return false
  const { error } = await supabase.functions.invoke('call-push', {
    body: { action: 'register_android', token: registration.token },
  })
  if (error) throw new Error(error.message || 'The Android call notification token could not be saved.')
  return true
}

async function registerExistingSubscription(supabase: SupabaseClient) {
  if (supportsNativeTikoraCallPush()) {
    try { return await registerAndroidDevice(supabase, false) } catch { return false }
  }
  if (!isTikoraCallPushConfigured() || Notification.permission !== 'granted') return false
  const registration = await navigator.serviceWorker.register('/tikora-call-sw.js', { scope: '/' })
  await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.getSubscription()
  if (!subscription) return false
  const { error } = await supabase.functions.invoke('call-push', {
    body: { action: 'register_web', subscription: subscription.toJSON(), userAgent: navigator.userAgent },
  })
  if (error) throw new Error(error.message || 'The call alert subscription could not be synchronized.')
  return true
}

export async function syncTikoraCallPushSubscription(supabase: SupabaseClient) {
  return registerExistingSubscription(supabase)
}

export async function enableTikoraCallPush(supabase: SupabaseClient) {
  if (!isTikoraCallPushConfigured()) {
    throw new Error('Background call alerts are not configured for this deployment yet.')
  }
  if (supportsNativeTikoraCallPush()) {
    const registered = await registerAndroidDevice(supabase, true)
    if (!registered) throw new Error('Android did not return a Firebase device token.')
    return true
  }
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error(permission === 'denied'
      ? 'Notifications are blocked for this site in your browser settings.'
      : 'Allow notifications to receive calls when Tikora is not open.')
  }
  const registration = await navigator.serviceWorker.register('/tikora-call-sw.js', { scope: '/' })
  await navigator.serviceWorker.ready
  let subscription = await registration.pushManager.getSubscription()
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(vapidPublicKey),
    })
  }
  const { error } = await supabase.functions.invoke('call-push', {
    body: { action: 'register_web', subscription: subscription.toJSON(), userAgent: navigator.userAgent },
  })
  if (error) throw new Error(error.message || 'The call alert subscription could not be saved.')
  return subscription
}

export async function disableTikoraCallPush(supabase: SupabaseClient) {
  if (supportsNativeTikoraCallPush()) {
    try {
      const { token } = await getNativeTikoraCallPushToken()
      if (token) {
        await supabase.functions.invoke('call-push', {
          body: { action: 'unregister_android', token },
        })
      }
    } finally {
      await deleteNativeTikoraCallPushToken().catch(() => undefined)
    }
    return
  }
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  const registration = await navigator.serviceWorker.getRegistration('/')
  const subscription = await registration?.pushManager.getSubscription()
  if (!subscription) return
  try {
    await supabase.functions.invoke('call-push', {
      body: { action: 'unregister_web', endpoint: subscription.endpoint },
    })
  } finally {
    await subscription.unsubscribe().catch(() => false)
  }
}
