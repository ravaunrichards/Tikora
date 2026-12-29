const TIKORA_CALL_NOTIFICATION_TAG = 'tikora-incoming-call'

self.addEventListener('push', (event) => {
  let payload = {}
  try { payload = event.data ? event.data.json() : {} } catch { payload = {} }
  if (!payload.callId) return
  if (payload.type === 'call_cancelled') {
    const tag = TIKORA_CALL_NOTIFICATION_TAG + '-' + payload.callId
    event.waitUntil(self.registration.getNotifications({ tag }).then((notifications) => notifications.forEach((notification) => notification.close())))
    return
  }
  if (payload.type !== 'incoming_call') return

  const title = payload.callType === 'video' ? 'Incoming video call' : 'Incoming voice call'
  const caller = typeof payload.callerName === 'string' && payload.callerName.trim()
    ? payload.callerName.trim()
    : 'A TIKORA user'
  const options = {
    body: caller + ' is calling you. Open TIKORA to answer.',
    icon: '/assets/brand/tikora-symbol.png',
    badge: '/assets/brand/tikora-symbol.png',
    tag: TIKORA_CALL_NOTIFICATION_TAG + '-' + payload.callId,
    renotify: true,
    requireInteraction: false,
    vibrate: [500, 200, 500, 200, 900],
    data: { callId: payload.callId, url: '/' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL('/', self.location.origin).href
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && 'focus' in client) {
        await client.focus()
        client.postMessage({ type: 'TIKORA_INCOMING_CALL', callId: event.notification.data?.callId })
        return
      }
    }
    await self.clients.openWindow(target)
  })())
})
