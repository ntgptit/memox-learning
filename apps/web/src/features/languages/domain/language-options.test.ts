import { describe, expect, it } from 'vitest'

import { languageOptions } from './language-options'

describe('languageOptions', () => {
  const catalogue = [
    { id: 4, name: 'Arabic' },
    { id: 5, name: 'Korean' },
    { id: 1, name: 'English' },
    { id: 2, name: 'Vietnamese' },
  ]

  it('lists every language of the catalogue, by name, with string ids', () => {
    expect(languageOptions(catalogue, 'vi')).toEqual([
      { id: '4', label: 'Arabic' },
      { id: '1', label: 'English' },
      { id: '5', label: 'Korean' },
      { id: '2', label: 'Vietnamese' },
    ])
  })

  it('does not drop or filter anything: a language added to the catalogue is offered', () => {
    expect(languageOptions([...catalogue, { id: 6, name: 'Thai' }], 'en').map((option) => option.label)).toContain('Thai')
    expect(languageOptions([], 'vi')).toEqual([])
  })

  it('sorts without regard to case or accents', () => {
    expect(languageOptions([{ id: 1, name: 'zulu' }, { id: 2, name: 'Árabe' }, { id: 3, name: 'Basque' }], 'es').map((option) => option.label)).toEqual(['Árabe', 'Basque', 'zulu'])
  })
})
