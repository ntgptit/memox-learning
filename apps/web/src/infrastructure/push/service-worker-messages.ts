type Unsubscribe = () => void

export type ServiceWorkerMessage = Readonly<Record<string, unknown>> & { type: string }

type MessageSource = {
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void
  removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void
}

function browserServiceWorker(): MessageSource | undefined {
  return typeof navigator === 'undefined' || !('serviceWorker' in navigator) ? undefined : navigator.serviceWorker
}

export function onServiceWorkerMessage(
  type: string,
  listener: (message: ServiceWorkerMessage) => void,
  source: MessageSource | undefined = browserServiceWorker(),
): Unsubscribe {
  if (source === undefined) return () => undefined
  const handle = (event: MessageEvent) => {
    const data: unknown = event.data
    if (typeof data !== 'object' || data === null || (data as { type?: unknown }).type !== type) return
    listener(data as ServiceWorkerMessage)
  }
  source.addEventListener('message', handle)
  return () => source.removeEventListener('message', handle)
}
