import type { MessageId } from '@/l10n/messages'

export type CatalogueKind = 'partOfSpeech' | 'gender'

export interface LabelledCatalogueRow {
  code: string
  abbreviation: string
  label_vi?: string | null
  label_en?: string | null
}

type Translate = (id: MessageId) => string

const PART_OF_SPEECH: Readonly<Record<string, MessageId>> = {
  verb: 'card.partOfSpeech.verb',
  noun: 'card.partOfSpeech.noun',
  adjective: 'card.partOfSpeech.adjective',
  adverb: 'card.partOfSpeech.adverb',
  pronoun: 'card.partOfSpeech.pronoun',
  preposition: 'card.partOfSpeech.preposition',
  conjunction: 'card.partOfSpeech.conjunction',
  interjection: 'card.partOfSpeech.interjection',
  article: 'card.partOfSpeech.article',
  prefix: 'card.partOfSpeech.prefix',
  suffix: 'card.partOfSpeech.suffix',
}

const GENDER: Readonly<Record<string, MessageId>> = {
  masculine: 'card.gender.masculine',
  feminine: 'card.gender.feminine',
  neuter: 'card.gender.neuter',
  plural: 'card.gender.plural',
  common: 'card.gender.common',
  masculine_plural: 'card.gender.masculinePlural',
  feminine_plural: 'card.gender.femininePlural',
  neuter_plural: 'card.gender.neuterPlural',
  common_plural: 'card.gender.commonPlural',
}

const FALLBACK: Readonly<Record<CatalogueKind, Readonly<Record<string, MessageId>>>> = { partOfSpeech: PART_OF_SPEECH, gender: GENDER }

function storedLabel(row: LabelledCatalogueRow, locale: string): string {
  const label = locale.startsWith('vi') ? row.label_vi : row.label_en
  return (label ?? '').trim()
}

export function catalogueLabel(kind: CatalogueKind, row: LabelledCatalogueRow, locale: string, t: Translate): string {
  const stored = storedLabel(row, locale)
  if (stored !== '') return stored
  const table = FALLBACK[kind]
  const id = Object.hasOwn(table, row.code) ? table[row.code] : undefined
  if (id !== undefined) return t(id)
  return row.abbreviation !== '' ? row.abbreviation : row.code
}
