import { describe, expect, it } from 'vitest'

import { languagePairName } from './language-pair-name'

const catalogue = [
  { id: 1, name: 'Korean' },
  { id: 2, name: 'Vietnamese' },
]

describe('languagePairName', () => {
  it('names the pair in its stored order', () => {
    expect(languagePairName(catalogue, 1, 2)).toBe('Korean → Vietnamese')
    expect(languagePairName(catalogue, 2, 1)).toBe('Vietnamese → Korean')
  })

  it('leaves out a language the list does not have yet', () => {
    expect(languagePairName(catalogue, 1, 9)).toBe('Korean')
    expect(languagePairName([], 1, 2)).toBe('')
  })
})
