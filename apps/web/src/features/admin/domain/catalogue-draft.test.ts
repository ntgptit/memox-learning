import { describe, expect, it } from 'vitest'

import type { CatalogueEntry, CatalogueLanguage } from './catalogue'
import {
  catalogueFailure,
  checkEntryDraft,
  checkLanguageDraft,
  emptyEntryDraft,
  emptyLanguageDraft,
  entryDraftOf,
  languageDraftOf,
  lockedGenderIds,
} from './catalogue-draft'

const arabic: CatalogueLanguage = {
  id: 4, code: 'ar', name: 'Arabic', nativeName: 'العربية', iso6391: 'ar', iso6393: 'ara', locale: 'ar', textDirection: 'rtl', kind: 'language',
  sortGroup: 1, importance: 80, isActive: true, genderIds: [1, 2], genderUsage: { 2: 3 }, usage: 5,
}
const noun: CatalogueEntry = { id: 2, code: 'noun', abbreviation: 'n.', labelVi: 'Danh từ', labelEn: 'Noun', isActive: true, usage: 9 }

describe('checkLanguageDraft', () => {
  it('turns a filled draft into the RPC input, trimmed, blanks as null', () => {
    const draft = { ...emptyLanguageDraft(), code: 'de', name: ' German ', nativeName: 'Deutsch', iso6391: 'de', iso6393: '', locale: ' ', sortGroup: '1', importance: '50' }
    expect(checkLanguageDraft(draft)).toEqual({
      ok: true,
      input: { id: null, code: 'de', name: 'German', nativeName: 'Deutsch', iso6391: 'de', iso6393: null, locale: null, textDirection: 'ltr', kind: 'language', sortGroup: 1, importance: 50, isActive: true },
    })
  })

  it('round-trips a stored language', () => {
    const check = checkLanguageDraft(languageDraftOf(arabic))
    expect(check.ok && check.input).toMatchObject({ id: 4, code: 'ar', textDirection: 'rtl', iso6393: 'ara', sortGroup: 1, importance: 80 })
  })

  it('reports every wrong field with the limits of the server', () => {
    const draft = { ...emptyLanguageDraft(), code: 'De', name: '', nativeName: 'x'.repeat(61), iso6391: 'deu', iso6393: 'de', locale: 'de_DE', sortGroup: '-1', importance: 'many' }
    expect(checkLanguageDraft(draft)).toEqual({ ok: false, problems: ['code', 'name', 'nativeName', 'iso6391', 'iso6393', 'locale', 'sortGroup', 'importance'] })
  })

  it('accepts a code with a dash and a region locale, refuses a sort above the smallint range', () => {
    expect(checkLanguageDraft({ ...emptyLanguageDraft(), code: 'zh-hant', name: 'Chinese', nativeName: '中文', locale: 'zh-Hant-TW', sortGroup: '1', importance: '1' }).ok).toBe(true)
    expect(checkLanguageDraft({ ...emptyLanguageDraft(), code: 'zh', name: 'Chinese', nativeName: '中文', sortGroup: '40000', importance: '1' })).toEqual({ ok: false, problems: ['sortGroup'] })
  })
})

describe('checkEntryDraft', () => {
  it('needs a code, an abbreviation and both labels', () => {
    expect(checkEntryDraft({ ...emptyEntryDraft(), code: 'particle', abbreviation: 'part.', labelVi: 'Trợ từ', labelEn: 'Particle' })).toEqual({
      ok: true,
      input: { id: null, code: 'particle', abbreviation: 'part.', labelVi: 'Trợ từ', labelEn: 'Particle', isActive: true },
    })
    expect(checkEntryDraft({ ...emptyEntryDraft(), code: 'x', abbreviation: 'x'.repeat(13), labelVi: ' ', labelEn: 'y'.repeat(61) })).toEqual({ ok: false, problems: ['code', 'abbreviation', 'labelVi', 'labelEn'] })
  })

  it('round-trips a stored entry', () => {
    const check = checkEntryDraft({ ...entryDraftOf(noun), isActive: false })
    expect(check.ok && check.input).toEqual({ id: 2, code: 'noun', abbreviation: 'n.', labelVi: 'Danh từ', labelEn: 'Noun', isActive: false })
  })
})

describe('lockedGenderIds', () => {
  it('locks the genders a card side of the language uses', () => {
    expect([...lockedGenderIds(arabic)]).toEqual([2])
  })
})

describe('catalogueFailure', () => {
  it('names the refusal from the SQLSTATE', () => {
    expect(catalogueFailure({ code: '23505' })).toBe('duplicate')
    expect(catalogueFailure({ code: '23503' })).toBe('inUse')
    expect(catalogueFailure({ code: '42501' })).toBe('forbidden')
    expect(catalogueFailure({ code: '22023' })).toBe('invalid')
    expect(catalogueFailure(new Error('network'))).toBe('failed')
    expect(catalogueFailure(null)).toBe('failed')
  })
})

describe('catalogueTabOf', () => {
  it('reads a known tab and falls back to languages', async () => {
    const { catalogueTabOf } = await import('./catalogue')
    expect(catalogueTabOf('genders')).toBe('genders')
    expect(catalogueTabOf('games')).toBe('games')
    expect(catalogueTabOf('quizzes')).toBe('languages')
    expect(catalogueTabOf(undefined)).toBe('languages')
  })
})

describe('entryLabel', () => {
  it('shows the label of the interface language, then the other one, then the abbreviation', async () => {
    const { entryLabel } = await import('./catalogue-draft')
    expect(entryLabel(noun, 'vi')).toBe('Danh từ')
    expect(entryLabel(noun, 'en')).toBe('Noun')
    expect(entryLabel({ ...noun, labelEn: '' }, 'en')).toBe('Danh từ')
    expect(entryLabel({ ...noun, labelVi: '', labelEn: '' }, 'vi')).toBe('n.')
  })
})
