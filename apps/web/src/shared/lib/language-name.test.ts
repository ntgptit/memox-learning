import { describe, expect, it } from 'vitest'

import { languageDisplayName, localizeLanguageOptions } from './language-name'

describe('languageDisplayName', () => {
  it('names the language in the interface language, not by the catalogue name', () => {
    expect(languageDisplayName('ko', 'vi', 'Korean')).toBe('Tiếng Hàn')
  })

  it('keeps the catalogue name when there is no code or it is not a language tag', () => {
    expect(languageDisplayName(undefined, 'vi', 'Korean')).toBe('Korean')
    expect(languageDisplayName('not a tag', 'vi', 'Korean')).toBe('Korean')
  })
})

describe('localizeLanguageOptions', () => {
  it('relabels every choice in the interface language and sorts by that label', () => {
    const options = [
      { id: '1', label: 'Korean', code: 'ko' },
      { id: '2', label: 'Vietnamese', code: 'vi' },
      { id: '3', label: 'English', code: 'en' },
    ]
    expect(localizeLanguageOptions(options, 'vi').map((option) => option.label)).toEqual(['Tiếng Anh', 'Tiếng Hàn', 'Tiếng Việt'])
    expect(localizeLanguageOptions(options, 'vi')[1]).toEqual({ id: '1', label: 'Tiếng Hàn', code: 'ko' })
  })
})
