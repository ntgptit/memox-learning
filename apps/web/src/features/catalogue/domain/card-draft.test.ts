import { describe, expect, it } from 'vitest'

import { duplicateKey, normalizeCardDraft } from './card-draft'

describe('normalizeCardDraft', () => {
  it('trims text, turns blank optional fields into null and dedupes genders', () => {
    const result = normalizeCardDraft({
      deckId: 'd',
      first: { text: '  run ', transcription: ' ', example: ' I run. ', genderIds: [2, 1, 2] },
      second: { text: 'chạy', note: '' },
    })
    expect(result).toEqual({
      ok: true,
      value: {
        deckId: 'd',
        partOfSpeechId: null,
        first: { text: 'run', transcription: null, example: 'I run.', note: null, genderIds: [1, 2] },
        second: { text: 'chạy', transcription: null, example: null, note: null, genderIds: [] },
      },
    })
  })

  it('requires text on both sides (BR-WORD-02)', () => {
    expect(normalizeCardDraft({ deckId: 'd', first: { text: ' ' }, second: { text: '' } })).toEqual({
      ok: false,
      error: ['first_text_required', 'second_text_required'],
    })
    expect(normalizeCardDraft({ deckId: 'd', first: { text: 'a' }, second: { text: ' ' } })).toEqual({ ok: false, error: ['second_text_required'] })
  })
})

describe('duplicateKey', () => {
  it('folds case beyond ASCII and ignores surrounding spaces', () => {
    expect(duplicateKey('  Đường ')).toBe(duplicateKey('đường'))
    expect(duplicateKey('Straße')).toBe('straße')
  })

  it('treats composed and decomposed forms as equal', () => {
    expect(duplicateKey('é')).toBe(duplicateKey('é'))
  })
})
