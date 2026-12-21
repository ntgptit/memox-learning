import { describe, expect, it } from 'vitest'

import { clearDraft, readDraft, writeDraft } from './support-draft'

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { items: Map<string, string> } {
  const items = new Map<string, string>()
  return { items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value), removeItem: (key) => void items.delete(key) }
}

describe('the support chat draft', () => {
  it('keeps one draft per account', () => {
    const storage = memoryStorage()
    writeDraft('u1', 'hello', storage)
    writeDraft('u2', 'other', storage)
    expect(readDraft('u1', storage)).toBe('hello')
    expect(readDraft('u2', storage)).toBe('other')
    expect(readDraft('u3', storage)).toBe('')
  })

  it('removes the draft when the text is empty or cleared', () => {
    const storage = memoryStorage()
    writeDraft('u1', 'hello', storage)
    writeDraft('u1', '', storage)
    expect(storage.items.size).toBe(0)
    writeDraft('u1', 'again', storage)
    clearDraft('u1', storage)
    expect(readDraft('u1', storage)).toBe('')
  })

  it('does nothing and reads nothing when storage is missing or throws', () => {
    expect(readDraft('u1', null)).toBe('')
    expect(() => writeDraft('u1', 'x', null)).not.toThrow()
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
      removeItem: () => {
        throw new Error('blocked')
      },
    }
    expect(readDraft('u1', broken)).toBe('')
    expect(() => writeDraft('u1', 'x', broken)).not.toThrow()
    expect(() => clearDraft('u1', broken)).not.toThrow()
  })
})
