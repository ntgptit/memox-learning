import { describe, expect, it } from 'vitest'

import { getDeviceId } from './device-id'
import { isUuid } from './ids'

function memoryStorage() {
  const values = new Map<string, string>()
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) }
}

describe('getDeviceId', () => {
  it('creates a uuid once and returns the same id afterwards', () => {
    const storage = memoryStorage()
    const id = getDeviceId(storage)
    expect(isUuid(id)).toBe(true)
    expect(getDeviceId(storage)).toBe(id)
  })

  it('falls back to one in-memory id when storage throws', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => undefined,
    }
    const first = getDeviceId(broken)
    expect(getDeviceId(broken)).toBe(first)
  })
})
