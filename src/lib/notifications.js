/** Notifications of the operating system, for when the terminal is in the background. */
const STORAGE_KEY = 'okinoko_alerts'

export const canNotify = () => 'Notification' in window && 'serviceWorker' in navigator

/** Switched on by the user and still allowed by the browser. */
export const areAlertsOn = () =>
  canNotify() && Notification.permission === 'granted' && localStorage.getItem(STORAGE_KEY) === '1'

/** Resolves to whether alerts are on afterwards: the browser may refuse. */
export async function setAlertsOn(on) {
  localStorage.setItem(STORAGE_KEY, on ? '1' : '0')
  if (!on || !canNotify()) return false
  if ((await Notification.requestPermission()) !== 'granted') return false
  await navigator.serviceWorker.register('/sw.js')
  return true
}

/** link: { type, id } of what a click opens. A newer alert about the same thing replaces the older one. */
export async function showNotification(title, body, link) {
  if (!areAlertsOn()) return
  const registration = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  registration.showNotification(title, {
    body,
    icon: '/oki_logo.png',
    tag: link ? `${link.type}-${link.id}` : undefined,
    renotify: Boolean(link),
    data: { link },
  })
}

/** Calls back when a notification was clicked. Returns the cleanup. */
export function onNotificationClick(callback) {
  if (!canNotify()) return () => {}
  const listener = ({ data }) => data?.type === 'open-link' && data.link && callback(data.link)
  navigator.serviceWorker.addEventListener('message', listener)
  return () => navigator.serviceWorker.removeEventListener('message', listener)
}
