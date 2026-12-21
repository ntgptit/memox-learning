import type { CatalogueEntry, CatalogueLanguage, EntryInput, LanguageInput, LanguageKind, TextDirection } from './catalogue'

export const CATALOGUE_NAME_MAX = 60
export const CATALOGUE_LABEL_MAX = 60
export const CATALOGUE_ABBREVIATION_MAX = 12
const SMALLINT_MAX = 32767

export interface LanguageDraft {
  id: number | null
  code: string
  name: string
  nativeName: string
  iso6391: string
  iso6393: string
  locale: string
  textDirection: TextDirection
  kind: LanguageKind
  sortGroup: string
  importance: string
  isActive: boolean
}

export type LanguageProblem = 'code' | 'name' | 'nativeName' | 'iso6391' | 'iso6393' | 'locale' | 'sortGroup' | 'importance'

export interface EntryDraft {
  id: number | null
  code: string
  abbreviation: string
  labelVi: string
  labelEn: string
  isActive: boolean
}

export type EntryProblem = 'code' | 'abbreviation' | 'labelVi' | 'labelEn'

export type DraftCheck<Input, Problem> = { ok: true; input: Input } | { ok: false; problems: readonly Problem[] }

export type CatalogueFailure = 'duplicate' | 'inUse' | 'forbidden' | 'invalid' | 'failed'

export function emptyLanguageDraft(): LanguageDraft {
  return { id: null, code: '', name: '', nativeName: '', iso6391: '', iso6393: '', locale: '', textDirection: 'ltr', kind: 'language', sortGroup: '1', importance: '50', isActive: true }
}

export function languageDraftOf(language: CatalogueLanguage): LanguageDraft {
  return {
    id: language.id,
    code: language.code,
    name: language.name,
    nativeName: language.nativeName,
    iso6391: language.iso6391 ?? '',
    iso6393: language.iso6393 ?? '',
    locale: language.locale ?? '',
    textDirection: language.textDirection,
    kind: language.kind,
    sortGroup: String(language.sortGroup),
    importance: String(language.importance),
    isActive: language.isActive,
  }
}

export function emptyEntryDraft(): EntryDraft {
  return { id: null, code: '', abbreviation: '', labelVi: '', labelEn: '', isActive: true }
}

export function entryDraftOf(entry: CatalogueEntry): EntryDraft {
  return { id: entry.id, code: entry.code, abbreviation: entry.abbreviation, labelVi: entry.labelVi, labelEn: entry.labelEn, isActive: entry.isActive }
}

const lengthWithin = (text: string, max: number): boolean => text.length >= 1 && text.length <= max
const optional = (text: string): string | null => (text.trim() === '' ? null : text.trim())
const smallint = (text: string): number | null => (/^\d+$/.test(text.trim()) && Number(text.trim()) <= SMALLINT_MAX ? Number(text.trim()) : null)

export function checkLanguageDraft(draft: LanguageDraft): DraftCheck<LanguageInput, LanguageProblem> {
  const problems: LanguageProblem[] = []
  const code = draft.code.trim()
  const name = draft.name.trim()
  const nativeName = draft.nativeName.trim()
  const iso6391 = optional(draft.iso6391)
  const iso6393 = optional(draft.iso6393)
  const locale = optional(draft.locale)
  const sortGroup = smallint(draft.sortGroup)
  const importance = smallint(draft.importance)
  if (!/^[a-z][a-z0-9_-]{1,15}$/.test(code)) problems.push('code')
  if (!lengthWithin(name, CATALOGUE_NAME_MAX)) problems.push('name')
  if (!lengthWithin(nativeName, CATALOGUE_NAME_MAX)) problems.push('nativeName')
  if (iso6391 !== null && !/^[a-z]{2}$/.test(iso6391)) problems.push('iso6391')
  if (iso6393 !== null && !/^[a-z]{3}$/.test(iso6393)) problems.push('iso6393')
  if (locale !== null && !/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,3}$/.test(locale)) problems.push('locale')
  if (sortGroup === null) problems.push('sortGroup')
  if (importance === null) problems.push('importance')
  if (problems.length > 0 || sortGroup === null || importance === null) return { ok: false, problems }
  return {
    ok: true,
    input: { id: draft.id, code, name, nativeName, iso6391, iso6393, locale, textDirection: draft.textDirection, kind: draft.kind, sortGroup, importance, isActive: draft.isActive },
  }
}

export function checkEntryDraft(draft: EntryDraft): DraftCheck<EntryInput, EntryProblem> {
  const problems: EntryProblem[] = []
  const code = draft.code.trim()
  const abbreviation = draft.abbreviation.trim()
  const labelVi = draft.labelVi.trim()
  const labelEn = draft.labelEn.trim()
  if (!/^[a-z][a-z0-9_]{1,31}$/.test(code)) problems.push('code')
  if (!lengthWithin(abbreviation, CATALOGUE_ABBREVIATION_MAX)) problems.push('abbreviation')
  if (!lengthWithin(labelVi, CATALOGUE_LABEL_MAX)) problems.push('labelVi')
  if (!lengthWithin(labelEn, CATALOGUE_LABEL_MAX)) problems.push('labelEn')
  if (problems.length > 0) return { ok: false, problems }
  return { ok: true, input: { id: draft.id, code, abbreviation, labelVi, labelEn, isActive: draft.isActive } }
}

export function lockedGenderIds(language: CatalogueLanguage): ReadonlySet<number> {
  return new Set(Object.entries(language.genderUsage).flatMap(([id, sides]) => (sides > 0 ? [Number(id)] : [])))
}

const FAILURE_BY_STATE: Readonly<Record<string, CatalogueFailure>> = { '23505': 'duplicate', '23503': 'inUse', '42501': 'forbidden', '22023': 'invalid' }

export function catalogueFailure(error: unknown): CatalogueFailure {
  const code = typeof error === 'object' && error !== null && 'code' in error ? (error as { code: unknown }).code : undefined
  return typeof code === 'string' && Object.hasOwn(FAILURE_BY_STATE, code) ? (FAILURE_BY_STATE[code] ?? 'failed') : 'failed'
}

export function entryLabel(entry: CatalogueEntry, locale: string): string {
  const [own, other] = locale.startsWith('vi') ? [entry.labelVi, entry.labelEn] : [entry.labelEn, entry.labelVi]
  return [own, other, entry.abbreviation, entry.code].find((text) => text.trim() !== '') ?? entry.code
}
