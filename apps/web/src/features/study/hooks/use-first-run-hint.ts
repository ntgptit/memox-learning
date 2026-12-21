import { useCallback, useEffect, useRef, useState } from 'react'

import { readPreferences, savePreference } from '@/features/preferences'
import type { SqlDatabase } from '@/shared/lib/sql-database'
import { createLogger } from '@/shared/logging/logger'

const log = createLogger('first-run-hint')

export interface HintAccount {
  database: SqlDatabase | null
  ownerId: string
}

export interface FirstRunHintOptions {
  preference: 'game.review.swipe_hint_seen' | 'game.speech_rate_hint_seen' | 'game.recall_hint_seen'
  storageKey: string
  account?: HintAccount
  blocked?: boolean
  force?: boolean
}

function readDeviceFlag(key: string): boolean | undefined {
  try {
    return window.localStorage.getItem(key) !== null
  } catch {
    return undefined
  }
}

function writeDeviceFlag(key: string): void {
  try {
    window.localStorage.setItem(key, '1')
  } catch {
  }
}

export function useFirstRunHint({ preference, storageKey, account, blocked = false, force = false }: FirstRunHintOptions): { shown: boolean; settled: boolean; dismiss: () => void } {
  const [shown, setShown] = useState(force)
  const [settled, setSettled] = useState(force)
  const started = useRef(false)
  const mounted = useRef(true)
  const hasAccount = account !== undefined
  const database = account?.database ?? null
  const ownerId = account?.ownerId ?? null

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    if (force || blocked || started.current) return
    if (hasAccount && database === null) return
    started.current = true
    const finish = (show: boolean) => {
      if (!mounted.current) return
      setShown(show)
      setSettled(true)
    }
    const device = readDeviceFlag(storageKey)
    if (device === true) return finish(false)
    if (database === null || ownerId === null) {
      if (device === false) writeDeviceFlag(storageKey)
      return finish(true)
    }
    readPreferences(database).then(
      (values) => {
        if (values[preference]) {
          writeDeviceFlag(storageKey)
          return finish(false)
        }
        writeDeviceFlag(storageKey)
        savePreference(database, ownerId, preference, true).then(
          () => finish(true),
          (error: unknown) => {
            log.warn('saving the hint flag failed', error)
            finish(true)
          },
        )
      },
      (error: unknown) => {
        log.warn('reading the hint flag failed', error)
        finish(false)
      },
    )
  }, [force, blocked, hasAccount, database, ownerId, preference, storageKey])

  const dismiss = useCallback(() => setShown(false), [])
  return { shown, settled, dismiss }
}
