import { describe, expect, it } from 'vitest'

import { decideSnapshotWrite, nextLocalRevision } from './session-revision'

describe('decideSnapshotWrite', () => {
  it('applies the first write of a session', () => {
    expect(decideSnapshotWrite(null, 1)).toBe('applied')
  })

  it('applies only strictly newer revisions', () => {
    expect(decideSnapshotWrite({ revision: 1, status: 'active' }, 3)).toBe('applied')
    expect(decideSnapshotWrite({ revision: 3, status: 'paused' }, 3)).toBe('stale')
    expect(decideSnapshotWrite({ revision: 3, status: 'active' }, 2)).toBe('stale')
  })

  it('never reopens a completed session', () => {
    expect(decideSnapshotWrite({ revision: 5, status: 'completed' }, 9)).toBe('completed')
  })
})

describe('nextLocalRevision', () => {
  it('increments by one', () => {
    expect(nextLocalRevision(0)).toBe(1)
    expect(nextLocalRevision(41)).toBe(42)
  })

  it('rejects corrupt revisions', () => {
    expect(() => nextLocalRevision(-1)).toThrow(RangeError)
    expect(() => nextLocalRevision(1.5)).toThrow(RangeError)
  })
})
