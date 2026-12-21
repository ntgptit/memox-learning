import { describe, expect, it } from 'vitest'

import cases from './__fixtures__/repeat-state-v1-cases.json'
import { createRepeatState, parseRepeatState } from './repeat-session-state'

describe('Repeat snapshot v1 (shared cases with the SQL validator)', () => {
  it.each(cases)('$name -> valid=$valid', ({ state, valid }) => {
    const result = parseRepeatState(1, state)
    expect(result.ok, result.ok ? '' : result.error.join('; ')).toBe(valid)
  })

  it('rejects unknown versions', () => {
    expect(parseRepeatState(2, cases[0]?.state).ok).toBe(false)
  })
})

describe('createRepeatState', () => {
  it('starts at the first card with nothing answered', () => {
    const state = createRepeatState(['11111111-1111-4111-8111-111111111111'], ['33333333-3333-4333-8333-333333333331'], 'guess')
    expect(state).toEqual({
      deckIds: ['11111111-1111-4111-8111-111111111111'],
      queue: ['33333333-3333-4333-8333-333333333331'],
      game: 'guess',
      position: 0,
      pending: null,
      results: {},
    })
  })

  it('refuses an empty queue (nothing is due)', () => {
    expect(() => createRepeatState(['11111111-1111-4111-8111-111111111111'], [], 'guess')).toThrow()
  })
})
