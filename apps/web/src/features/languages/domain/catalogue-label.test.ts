import { describe, expect, it } from 'vitest'

import { MESSAGES, type MessageId } from '@/l10n/messages'

import { catalogueLabel } from './catalogue-label'

const t = (id: MessageId) => `t:${id}`
const verb = { code: 'verb', abbreviation: 'v.', label_vi: 'Động từ X', label_en: '' }

describe('catalogueLabel', () => {
  it('reads the label of the interface language from the catalogue', () => {
    expect(catalogueLabel('partOfSpeech', verb, 'vi', t)).toBe('Động từ X')
  })

  it('falls back to the app string of a known code when the label is empty', () => {
    expect(catalogueLabel('partOfSpeech', verb, 'en', t)).toBe('t:card.partOfSpeech.verb')
  })

  it('falls back to the app string when the device has not synced the label columns yet', () => {
    expect(catalogueLabel('gender', { code: 'feminine_plural', abbreviation: 'f.pl', label_vi: null, label_en: null }, 'vi', t)).toBe('t:card.gender.femininePlural')
  })

  it('shows the abbreviation of a new code without a label, then the code', () => {
    expect(catalogueLabel('partOfSpeech', { code: 'particle', abbreviation: 'part.', label_vi: '', label_en: '' }, 'vi', t)).toBe('part.')
    expect(catalogueLabel('gender', { code: 'animate', abbreviation: '', label_vi: null, label_en: null }, 'en', t)).toBe('animate')
  })

  it('reads the English label for an English interface and trims blanks', () => {
    expect(catalogueLabel('gender', { code: 'animate', abbreviation: 'an.', label_vi: 'Động vật', label_en: ' Animate ' }, 'en', t)).toBe('Animate')
  })

  it('has a real app string for every seeded code, as the fallback (S18)', () => {
    const vi = (id: MessageId) => (MESSAGES.vi as Record<string, string>)[id] ?? id
    const parts = ['verb', 'noun', 'adjective', 'adverb', 'pronoun', 'preposition', 'conjunction', 'interjection', 'article', 'prefix', 'suffix']
    const genders = ['masculine', 'feminine', 'neuter', 'plural', 'common', 'masculine_plural', 'feminine_plural', 'neuter_plural', 'common_plural']
    for (const code of parts) expect(catalogueLabel('partOfSpeech', { code, abbreviation: '' }, 'vi', vi)).not.toMatch(/^card\.|^[a-z_]+$/)
    for (const code of genders) expect(catalogueLabel('gender', { code, abbreviation: '' }, 'vi', vi)).not.toMatch(/^card\.|^[a-z_]+$/)
    expect(catalogueLabel('partOfSpeech', { code: 'conjunction', abbreviation: 'conj.' }, 'vi', vi)).toBe('Liên từ')
    expect(catalogueLabel('gender', { code: 'neuter_plural', abbreviation: 'n.pl' }, 'vi', vi)).toBe('Giống trung số nhiều')
  })
})
