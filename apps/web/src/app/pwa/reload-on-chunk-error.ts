import { reloadIntoNewBuild } from './reload-latest'

const RETRY_WINDOW_MS = 60_000
const STORAGE_KEY = 'studybloom.chunk-reload-at'

const CHUNK_MESSAGE = /dynamically imported module|importing a module script failed|error loading dynamically imported module/i

export interface ChunkReloadDeps {
  now?: () => number
  reload?: () => Promise<void>
  storage?: Pick<Storage, 'getItem' | 'setItem'> | undefined
}

function allowReload({ now = Date.now, storage }: ChunkReloadDeps): boolean {
  try {
    const last = Number(storage?.getItem(STORAGE_KEY) ?? 0)
    if (now() - last < RETRY_WINDOW_MS) return false
    storage?.setItem(STORAGE_KEY, String(now()))
  } catch {
  }
  return true
}

export function reloadOnChunkError(deps: ChunkReloadDeps = {}): () => void {
  const reload = deps.reload ?? (() => reloadIntoNewBuild())
  const storage = 'storage' in deps ? deps.storage : safeSessionStorage()
  const attempt = () => {
    if (!allowReload({ ...deps, storage })) return false
    void reload()
    return true
  }
  const onPreloadError = (event: Event) => {
    if (attempt()) event.preventDefault()
  }
  const onRejection = (event: PromiseRejectionEvent) => {
    const message = event.reason instanceof Error ? event.reason.message : String(event.reason)
    if (CHUNK_MESSAGE.test(message) && attempt()) event.preventDefault()
  }
  window.addEventListener('vite:preloadError', onPreloadError)
  window.addEventListener('unhandledrejection', onRejection)
  return () => {
    window.removeEventListener('vite:preloadError', onPreloadError)
    window.removeEventListener('unhandledrejection', onRejection)
  }
}

function safeSessionStorage(): Storage | undefined {
  try {
    return window.sessionStorage
  } catch {
    return undefined
  }
}
