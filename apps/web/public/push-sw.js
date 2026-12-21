// Web Push in the browser and the installed PWA (docs/product/features/notifications.md N8). vite.config.ts pulls this file into the
// generated service worker (workbox importScripts), so the push and tap handlers live next to the offline cache without a custom worker.
// The server sends a fixed JSON message { title, body, url } and never the notification's own content (supabase/functions/push/core/messages.ts).
/* eslint-env serviceworker */
/* global self, clients */

self.addEventListener('push', (event) => {
  let message = null
  try {
    message = event.data ? event.data.json() : null
  } catch {
    message = null
  }
  if (message === null || typeof message.title !== 'string') return
  event.waitUntil(
    self.registration.showNotification(message.title, {
      body: typeof message.body === 'string' ? message.body : '',
      icon: '/icons/icon-192.png',
      data: { url: typeof message.url === 'string' ? message.url : '/' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  // Only an in-app path is followed; anything else opens the start screen.
  const url = typeof event.notification.data?.url === 'string' && event.notification.data.url.startsWith('/') ? event.notification.data.url : '/'
  // A window this worker controls runs the app: it routes the tap itself (src/app/routing/web-push-navigation.ts), so the page is not
  // reloaded. navigate() would fail on a window the worker does not control, so without one a new window opens at the path.
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((windows) => {
      const open = windows.find((client) => 'focus' in client)
      if (!open) return clients.openWindow(url)
      open.postMessage({ type: 'push-navigate', url })
      return open.focus()
    }),
  )
})

// The browser replaced or dropped the subscription: the open app registers the device again (src/app/shell/push-device-sync.tsx).
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const client of windows) client.postMessage({ type: 'push-subscription-changed' })
    }),
  )
})
