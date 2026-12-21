import { describe, expect, it } from 'vitest'

import { ILLUSTRATION_COUNT, ILLUSTRATION_KEYS, illustrationKeyOf, isIllustrationKey, resolveIllustrationKey } from './illustration-key'

describe('the default illustration keys (ADR 0008)', () => {
  it('are exactly 1 to 30', () => {
    expect(ILLUSTRATION_COUNT).toBe(30)
    expect(ILLUSTRATION_KEYS).toEqual(Array.from({ length: 30 }, (_, index) => index + 1))
  })

  it.each([
    [1, true],
    [30, true],
    [0, false],
    [31, false],
    [2.5, false],
    [Number.NaN, false],
  ])('%s is a key: %s', (value, expected) => {
    expect(isIllustrationKey(value)).toBe(expected)
  })
})

describe('illustrationKeyOf: the key an item without a choice shows, from its id', () => {
  it('is stable for the same id, whatever its case, and always a key', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e'
    expect(illustrationKeyOf(id)).toBe(illustrationKeyOf(id.toUpperCase()))
    expect(isIllustrationKey(illustrationKeyOf(id))).toBe(true)
  })

  it('pins known ids to known keys, so a change of the hash is seen (every device must show the same picture)', () => {
    expect(['a', 'deck-1', '00000000-0000-4000-8000-00000000d001', ''].map(illustrationKeyOf)).toEqual([11, 17, 21, 2])
  })

  it('spreads many ids over all thirty pictures', () => {
    const used = new Set(Array.from({ length: 600 }, (_, index) => illustrationKeyOf(`deck-${index}`)))
    expect(used.size).toBe(30)
  })
})

describe('resolveIllustrationKey: the chosen key wins, anything else falls back to the id', () => {
  it.each([
    [7, 7],
    [null, 'seed'],
    [undefined, 'seed'],
    [0, 'seed'],
    [31, 'seed'],
    [3.2, 'seed'],
  ] as const)('key %s', (key, expected) => {
    expect(resolveIllustrationKey(key, 'deck-42')).toBe(expected === 'seed' ? illustrationKeyOf('deck-42') : expected)
  })
})
