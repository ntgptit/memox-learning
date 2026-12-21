import type { PowerSyncBackendConnector } from '@powersync/web'

import type { Logger } from '@/shared/logging/logger'
import { markStartup } from '@/shared/logging/startup-marks'

export type LifecycleDatabase = Readonly<{
  init(): Promise<void>
  connect(connector: PowerSyncBackendConnector): Promise<void>
  disconnect(): Promise<void>
  disconnectAndClear(): Promise<void>
  close(): Promise<void>
}>

export type PageVisibility = Readonly<{
  hidden(): boolean
  onChange(listener: () => void): () => void
}>

export type LocalOwnerStore = Readonly<{
  read(): string | null
  write(userId: string | null): void
}>

export type SyncLifecycleDeps<Db extends LifecycleDatabase> = Readonly<{
  createDatabase(): Db | Promise<Db>
  createConnector(): PowerSyncBackendConnector | null | Promise<PowerSyncBackendConnector | null>
  initializeAccount(): Promise<void>
  owner: LocalOwnerStore
  logger: Logger
  visibility?: PageVisibility
}>

export type StartedSync<Db> = Readonly<{
  database: Db
  cloudSync: boolean
  reconnect(): Promise<void>
  release(): void
}>

export async function startSync<Db extends LifecycleDatabase>(deps: SyncLifecycleDeps<Db>, userId: string): Promise<StartedSync<Db>> {
  const database = await deps.createDatabase()
  await database.init()
  markStartup('database-open')

  const previousOwner = deps.owner.read()
  if (previousOwner !== null && previousOwner !== userId) {
    deps.logger.info('local database held another account; clearing it')
    await database.disconnectAndClear()
  }
  deps.owner.write(userId)

  try {
    await deps.initializeAccount()
  } catch (error) {
    deps.logger.warn('fc_accounts_initialize_my_account failed; continuing with local data', error)
  }
  markStartup('account-initialized')

  const connector = await deps.createConnector()
  if (connector === null) {
    deps.logger.info('no PowerSync URL configured; local-only')
    return { database, cloudSync: false, reconnect: () => Promise.resolve(), release: () => undefined }
  }

  const connect = (reason: string) => {
    deps.logger.info(`connecting PowerSync (${reason})`)
    database.connect(connector).catch((error: unknown) => deps.logger.error('PowerSync connect failed', error))
  }
  const hidden = () => deps.visibility?.hidden() ?? false
  const releaseVisibility = followVisibility(database, deps, hidden, connect)

  if (hidden()) deps.logger.info('page hidden at start; PowerSync connects once it is shown')
  else connect('start')
  const reconnect = async () => {
    await database.disconnect()
    if (!hidden()) connect('reconnect')
  }
  return { database, cloudSync: true, reconnect, release: releaseVisibility }
}

function followVisibility<Db extends LifecycleDatabase>(
  database: Db,
  deps: SyncLifecycleDeps<Db>,
  hidden: () => boolean,
  connect: (reason: string) => void,
): () => void {
  if (deps.visibility === undefined) return () => undefined
  let wasHidden = hidden()
  return deps.visibility.onChange(() => {
    const nowHidden = hidden()
    if (nowHidden === wasHidden) return
    wasHidden = nowHidden
    if (!nowHidden) {
      connect('page shown')
      return
    }
    deps.logger.info('page hidden; disconnecting PowerSync to release the sync lock')
    database.disconnect().catch((error: unknown) => deps.logger.warn('disconnecting PowerSync on hide failed', error))
  })
}

export function browserPageVisibility(target: Document | undefined = globalThis.document): PageVisibility | undefined {
  if (target === undefined) return undefined
  return {
    hidden: () => target.visibilityState === 'hidden',
    onChange(listener) {
      target.addEventListener('visibilitychange', listener)
      return () => target.removeEventListener('visibilitychange', listener)
    },
  }
}

export async function stopSync(database: LifecycleDatabase, owner: LocalOwnerStore): Promise<void> {
  await database.disconnectAndClear()
  owner.write(null)
  await database.close()
}

const OWNER_KEY = 'studybloom.localDatabaseOwner'

export function browserOwnerStore(storage: Storage | undefined = globalThis.localStorage): LocalOwnerStore {
  return {
    read() {
      try {
        return storage?.getItem(OWNER_KEY) ?? null
      } catch {
        return null
      }
    },
    write(userId) {
      try {
        if (userId === null) storage?.removeItem(OWNER_KEY)
        else storage?.setItem(OWNER_KEY, userId)
      } catch {
      }
    },
  }
}
