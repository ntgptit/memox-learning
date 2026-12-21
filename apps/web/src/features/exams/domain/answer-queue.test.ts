import { describe, expect, it } from 'vitest'

import { drop, enqueue, loadQueue, settle, storeQueue, type PendingSave } from './answer-queue'

function memoryStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial))
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

describe('answer queue', () => {
  it('keeps only the latest answer of a question, with the larger time', () => {
    const first = enqueue([], { ref: 'q1', answer: 2, timeMs: 4000 })
    const second = enqueue(enqueue(first, { ref: 'q2', answer: 'seoul', timeMs: 100 }), { ref: 'q1', answer: 3, timeMs: 1000 })
    expect(second).toEqual([
      { ref: 'q2', answer: 'seoul', timeMs: 100 },
      { ref: 'q1', answer: 3, timeMs: 4000 },
    ])
  })

  it('keeps a time-only save from replacing a queued answer, and an answer replaces a time-only save', () => {
    const answered = enqueue([], { ref: 'q1', answer: 2, timeMs: 1000 })
    expect(enqueue(answered, { ref: 'q1', answer: 3, timeMs: 3000, timeOnly: true })).toEqual([{ ref: 'q1', answer: 2, timeMs: 3000 }])
    const timed = enqueue([], { ref: 'q1', answer: null, timeMs: 3000, timeOnly: true })
    expect(enqueue(timed, { ref: 'q1', answer: 4, timeMs: 1000 })).toEqual([{ ref: 'q1', answer: 4, timeMs: 3000 }])
    expect(enqueue(timed, { ref: 'q1', answer: null, timeMs: 5000, timeOnly: true })).toEqual([{ ref: 'q1', answer: null, timeMs: 5000, timeOnly: true }])
  })

  it('settles a sent save, unless the question changed while it was on its way', () => {
    const sent: PendingSave = { ref: 'q1', answer: 2, timeMs: 10 }
    expect(settle([sent], sent)).toEqual([])
    const changed = enqueue([sent], { ref: 'q1', answer: 4, timeMs: 20 })
    expect(settle(changed, sent)).toEqual([{ ref: 'q1', answer: 4, timeMs: 20 }])
  })

  it('drops what waits for a locked question', () => {
    expect(drop([{ ref: 'q1', answer: 1, timeMs: 0 }, { ref: 'q2', answer: null, timeMs: 5 }], 'q1')).toEqual([{ ref: 'q2', answer: null, timeMs: 5 }])
  })

  it('survives a reload: stored per attempt, removed when empty', () => {
    const storage = memoryStorage()
    const queue: PendingSave[] = [{ ref: 'q1', answer: null, timeMs: 7 }, { ref: 'q2', answer: 'a', timeMs: 9 }]
    storeQueue(storage, 'attempt-1', queue)
    expect(loadQueue(storage, 'attempt-1')).toEqual(queue)
    expect(loadQueue(storage, 'attempt-2')).toEqual([])
    storeQueue(storage, 'attempt-1', [])
    expect(storage.items.size).toBe(0)
  })

  it('reads nothing from an entry it does not understand', () => {
    const key = 'studybloom.exam.pending.v1.a'
    expect(loadQueue(memoryStorage({ [key]: 'not json' }), 'a')).toEqual([])
    expect(loadQueue(memoryStorage({ [key]: '{"ref":"q1"}' }), 'a')).toEqual([])
    expect(loadQueue(memoryStorage({ [key]: '[{"ref":"q1","answer":{},"timeMs":1},{"ref":"q2","answer":1,"timeMs":2}]' }), 'a')).toEqual([{ ref: 'q2', answer: 1, timeMs: 2 }])
  })

  it('ignores a storage that refuses to write', () => {
    const refusing = { setItem: () => { throw new Error('quota') }, removeItem: () => { throw new Error('quota') } }
    expect(() => storeQueue(refusing, 'a', [{ ref: 'q', answer: 1, timeMs: 0 }])).not.toThrow()
  })
})
