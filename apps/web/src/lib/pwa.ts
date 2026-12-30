// 3.39 PWA plumbing: registers /sw.js (production only) and reports when a new version is waiting.

export type PwaHandle = { applyUpdate: () => void }

/** Only iOS defines `navigator.standalone`; it is true when the app was opened from the home screen. */
export const isIosHomeScreenApp = () => (navigator as Navigator & { standalone?: boolean }).standalone === true

/** Opened as an installed app (no browser bars), on any system. */
export const isInstalledApp = () => isIosHomeScreenApp() || window.matchMedia('(display-mode: standalone)').matches

/**
 * The first worker takes over a page that is already loaded, so what the page asked for before never went through it and
 * would be missing offline. This asks again for those files (the browser still has them at hand) so the worker saves them:
 * the ones already here and the ones still on their way, such as the Pokémon data on a slow connection.
 */
function saveForOffline() {
  const takeover = performance.now()
  const seen = new Set<string>()
  new PerformanceObserver((list) => {
    for (const { name, startTime } of list.getEntries()) {
      if (startTime > takeover || seen.has(name) || !name.startsWith(window.location.origin + import.meta.env.BASE_URL)) continue
      seen.add(name)
      fetch(name).catch(() => {}) // offline again already: it is saved on the next visit
    }
  }).observe({ type: 'resource', buffered: true })
}

/**
 * Registers the service worker and calls `onUpdate` when an updated worker has installed and is waiting. Returns a
 * handle whose `applyUpdate` activates it and reloads the page once it has taken over. A first-ever install (no
 * previous worker controlling the page) is not an update, so no prompt is shown for it and the page does not reload
 * (3.109: it did, closing whatever the visitor had just opened).
 */
export function registerServiceWorker(onUpdate: () => void): PwaHandle | null {
  if (!('serviceWorker' in navigator)) return null
  let waiting: ServiceWorker | null = null
  let reloading = false
  let controlled = navigator.serviceWorker.controller !== null

  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((registration) => {
    const track = (worker: ServiceWorker | null) => {
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          waiting = worker
          onUpdate()
        }
      })
    }
    if (registration.waiting && navigator.serviceWorker.controller) {
      waiting = registration.waiting
      onUpdate()
    }
    track(registration.installing)
    registration.addEventListener('updatefound', () => track(registration.installing))
  })

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true
      saveForOffline()
      return
    }
    if (reloading) return
    reloading = true
    window.location.reload()
  })

  return { applyUpdate: () => waiting?.postMessage('SKIP_WAITING') }
}
