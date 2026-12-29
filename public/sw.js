// Only shows notifications and brings the terminal to the front when one is
// clicked. It caches nothing.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { link } = event.notification.data ?? {}
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async ([client]) => {
      if (!client) return self.clients.openWindow(link ? `/#${link.type}/${link.id}` : '/')
      client.postMessage({ type: 'open-link', link })
      return client.focus()
    }),
  )
})
