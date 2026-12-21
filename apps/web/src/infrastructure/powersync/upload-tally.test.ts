import { describe, expect, it } from 'vitest'

import { hasUploadActivity, recordUploadOutcome, takeUploadTally } from './upload-tally'

describe('upload tally', () => {
  it('counts accepted and refused changes per table until taken, then starts again', () => {
    const database = {}
    expect(hasUploadActivity(database)).toBe(false)
    recordUploadOutcome(database, { uploaded: ['cards', 'cards', 'decks'], rejected: [{ table: 'study_sessions', code: '23514' }] })
    recordUploadOutcome(database, { uploaded: ['cards'], rejected: [{ table: 'study_sessions', code: '23514' }, { table: 'study_sessions', code: undefined }] })
    expect(hasUploadActivity(database)).toBe(true)

    const tally = takeUploadTally(database)
    expect(Object.fromEntries(tally.uploaded)).toEqual({ cards: 3, decks: 1 })
    expect(Object.fromEntries(tally.rejected)).toEqual({ study_sessions: { count: 3, codes: ['23514'] } })
    expect(hasUploadActivity(database)).toBe(false)
    expect(takeUploadTally(database).uploaded.size).toBe(0)
  })

  it('keeps one tally per database', () => {
    const first = {}
    const second = {}
    recordUploadOutcome(first, { uploaded: ['decks'], rejected: [] })
    expect(hasUploadActivity(second)).toBe(false)
  })
})
