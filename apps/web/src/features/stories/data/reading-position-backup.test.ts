import { describe, expect, it } from 'vitest'

import { START_POSITION } from '../domain/reading-position'

import { readPositionBackup, resetChapterInBackup, writePositionBackup } from './reading-position-backup'

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & { items: Map<string, string> } {
  const items = new Map<string, string>()
  return { items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value), removeItem: (key) => void items.delete(key) }
}

const PLACE = { ...START_POSITION, chapterId: 'c3', paragraphId: 'p2', charOffset: 140, paragraphPosition: 2, ratio: 0.5, readChapterIds: ['c1'], readAt: '2026-12-13T10:00:00.000Z' }

describe('the reading position kept on the device while the page closes (STY-18)', () => {
  it('keeps one place per account and story, and null removes it', () => {
    const storage = memoryStorage()
    writePositionBackup('u1', 's1', PLACE, storage)
    expect(readPositionBackup('u1', 's1', storage)).toEqual(PLACE)
    expect(readPositionBackup('u2', 's1', storage)).toBeNull()
    writePositionBackup('u1', 's1', null, storage)
    expect(readPositionBackup('u1', 's1', storage)).toBeNull()
    expect(storage.items.size).toBe(0)
  })

  it('forgets a chapter that was reset, so the copy cannot mark it read again (STY-20)', () => {
    const storage = memoryStorage()
    resetChapterInBackup('u1', 's1', 'c1', '2026-12-23T10:00:00.000Z', storage)
    expect(storage.items.size).toBe(0)
    writePositionBackup('u1', 's1', PLACE, storage)
    resetChapterInBackup('u1', 's1', 'c1', '2026-12-23T10:00:00.000Z', storage)
    expect(readPositionBackup('u1', 's1', storage)).toEqual({ ...PLACE, readChapterIds: [] })
  })

  it('ignores text that is not a reading position, and a missing storage', () => {
    const storage = memoryStorage()
    storage.items.set('studybloom.story.reading-position.u1.s1', '{"chapterId":3}')
    expect(readPositionBackup('u1', 's1', storage)).toBeNull()
    storage.items.set('studybloom.story.reading-position.u1.s1', '{oops')
    expect(readPositionBackup('u1', 's1', storage)).toBeNull()
    expect(readPositionBackup('u1', 's1', null)).toBeNull()
    expect(() => writePositionBackup('u1', 's1', PLACE, null)).not.toThrow()
  })
})
