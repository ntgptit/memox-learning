import { describe, expect, it } from 'vitest'

import { readCommentDraft, writeCommentDraft } from './comment-draft'

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { items: Map<string, string> } {
  const items = new Map<string, string>()
  return { items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value), removeItem: (key) => void items.delete(key) }
}

describe('the story comment draft (STY-30)', () => {
  it('keeps one draft per account and thread, and an empty text removes it', () => {
    const storage = memoryStorage()
    writeCommentDraft('u1', 'c1:p1', 'Hay', storage)
    writeCommentDraft('u1', 'c1:p2', 'Khác', storage)
    expect(readCommentDraft('u1', 'c1:p1', storage)).toBe('Hay')
    expect(readCommentDraft('u2', 'c1:p1', storage)).toBe('')
    writeCommentDraft('u1', 'c1:p1', '', storage)
    expect(readCommentDraft('u1', 'c1:p1', storage)).toBe('')
    expect(storage.items.size).toBe(1)
  })

  it('reads nothing when storage is missing', () => {
    expect(readCommentDraft('u1', 'c1:p1', null)).toBe('')
    expect(() => writeCommentDraft('u1', 'c1:p1', 'x', null)).not.toThrow()
  })
})
