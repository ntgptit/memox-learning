export const UPDATE_CHECK_MS = 60_000

type WorkerLike = Pick<ServiceWorker, 'state' | 'addEventListener' | 'removeEventListener'>
type Registration = Pick<ServiceWorkerRegistration, 'update' | 'installing'> & {
  addEventListener?: (type: 'updatefound', listener: () => void) => void
  removeEventListener?: (type: 'updatefound', listener: () => void) => void
}
type Page = Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>
type Window = Pick<typeof globalThis, 'addEventListener' | 'removeEventListener' | 'setInterval' | 'clearInterval'> & {
  navigator: Pick<Navigator, 'onLine'> & { serviceWorker?: Pick<ServiceWorkerContainer, 'controller'> }
}

export function watchForUpdates(
  registration: Registration,
  page: Page = document,
  win: Window = globalThis,
  onWaiting?: () => void,
): () => void {
  const check = () => {
    if (page.visibilityState !== 'visible') return
    if (!win.navigator.onLine) return
    if (registration.installing !== null) return
    void registration.update().catch(() => undefined)
  }
  const onVisible = () => check()
  let detachWorker: (() => void) | null = null
  const onUpdateFound = () => {
    detachWorker?.()
    detachWorker = null
    const worker = registration.installing as WorkerLike | null
    if (worker === null || onWaiting === undefined) return
    const notifyIfWaiting = () => {
      if (worker.state === 'installed' && win.navigator.serviceWorker?.controller != null) {
        onWaiting()
      }
    }
    if (worker.state === 'installed') {
      notifyIfWaiting()
      return
    }
    worker.addEventListener('statechange', notifyIfWaiting)
    detachWorker = () => worker.removeEventListener('statechange', notifyIfWaiting)
  }
  const timer = win.setInterval(check, UPDATE_CHECK_MS)
  page.addEventListener('visibilitychange', onVisible)
  win.addEventListener('online', check)
  registration.addEventListener?.('updatefound', onUpdateFound)
  return () => {
    win.clearInterval(timer)
    page.removeEventListener('visibilitychange', onVisible)
    win.removeEventListener('online', check)
    registration.removeEventListener?.('updatefound', onUpdateFound)
    detachWorker?.()
    detachWorker = null
  }
}
