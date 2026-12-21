import { useEffect, useState } from 'react'

import { DEFAULT_READ_HUB, type ReadHub } from './nav-map'

export const READ_HUB_STORAGE_KEY = 'memox:read-hub:v1'

type HubStorage = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): HubStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

function isReadHub(value: unknown): value is ReadHub {
  return value === '/ebooks' || value === '/stories'
}

export function readHubOfPath(pathname: string): ReadHub | null {
  for (const hub of ['/ebooks', '/stories'] as const) {
    if (pathname === hub || pathname.startsWith(`${hub}/`)) return hub
  }
  return null
}

export function lastReadHub(storage: HubStorage | null = defaultStorage()): ReadHub {
  try {
    const stored = storage?.getItem(READ_HUB_STORAGE_KEY)
    return isReadHub(stored) ? stored : DEFAULT_READ_HUB
  } catch {
    return DEFAULT_READ_HUB
  }
}

export function rememberReadHub(hub: ReadHub, storage: HubStorage | null = defaultStorage()): void {
  try {
    storage?.setItem(READ_HUB_STORAGE_KEY, hub)
  } catch {
    return
  }
}

export function useReadHub(pathname: string): ReadHub {
  const current = readHubOfPath(pathname)
  const [remembered, setRemembered] = useState<ReadHub>(() => current ?? lastReadHub())
  if (current !== null && current !== remembered) setRemembered(current)

  useEffect(() => {
    if (current !== null) rememberReadHub(current)
  }, [current])

  return current ?? remembered
}
