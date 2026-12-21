const WAIT_MS = 8000

type Worker = Pick<ServiceWorker, 'state' | 'postMessage' | 'addEventListener'>

function installed(worker: Worker): Promise<void> {
  return new Promise((resolve) => {
    if (worker.state !== 'installing') return resolve()
    worker.addEventListener('statechange', () => worker.state !== 'installing' && resolve())
  })
}

const timeout = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export async function reloadIntoNewBuild(container: ServiceWorkerContainer | undefined = globalThis.navigator?.serviceWorker, reload: () => void = () => window.location.reload()): Promise<void> {
  const takeOver = async () => {
    const registration = await container?.getRegistration()
    if (container === undefined || registration === undefined) return
    await registration.update().catch(() => undefined)
    const installing = registration.installing
    if (installing !== null) await installed(installing)
    const waiting = registration.waiting
    if (waiting === null) return
    const changed = new Promise<void>((resolve) => container.addEventListener('controllerchange', () => resolve(), { once: true }))
    waiting.postMessage({ type: 'SKIP_WAITING' })
    await changed
  }
  await Promise.race([takeOver().catch(() => undefined), timeout(WAIT_MS)])
  reload()
}
