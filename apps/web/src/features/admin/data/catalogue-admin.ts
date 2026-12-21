import type { SupabaseClient } from '@supabase/supabase-js'

import type { Catalogue, CatalogueEntry, CatalogueLanguage, CatalogueMediaRule, CatalogueStudyGame, EntryInput, EntryKind, LanguageInput, MediaRuleInput } from '../domain/catalogue'

interface LanguageRecord {
  id: number
  code: string
  name: string
  native_name: string
  iso639_1: string | null
  iso639_3: string | null
  locale: string | null
  text_direction: CatalogueLanguage['textDirection']
  kind: CatalogueLanguage['kind']
  sort_group: number
  importance: number
  is_active: boolean
  gender_ids: number[]
  gender_usage: Record<string, number>
  usage: number
}

interface EntryRecord {
  id: number
  code: string
  abbreviation: string
  label_vi: string
  label_en: string
  is_active: boolean
  usage: number
}

interface StudyGameRecord {
  id: number
  code: string
  sort_order: number
  usage: number | string
}

interface MediaRuleRecord {
  mime_type: string
  kind: CatalogueMediaRule['kind']
  extension: string
  max_bytes: number | string
  sniff_format: CatalogueMediaRule['sniffFormat']
  usage: number | string
}

interface CatalogueRecord {
  languages: LanguageRecord[]
  parts_of_speech: EntryRecord[]
  genders: EntryRecord[]
  study_games?: StudyGameRecord[]
  media_rules?: MediaRuleRecord[]
}

const ENTRY_RPC: Readonly<Record<EntryKind, string>> = { partOfSpeech: 'fc_reference_save_part_of_speech', gender: 'fc_reference_save_gender' }

function languageOf(record: LanguageRecord): CatalogueLanguage {
  return {
    id: Number(record.id),
    code: record.code,
    name: record.name,
    nativeName: record.native_name,
    iso6391: record.iso639_1,
    iso6393: record.iso639_3,
    locale: record.locale,
    textDirection: record.text_direction,
    kind: record.kind,
    sortGroup: Number(record.sort_group),
    importance: Number(record.importance),
    isActive: record.is_active,
    genderIds: record.gender_ids.map(Number),
    genderUsage: Object.fromEntries(Object.entries(record.gender_usage).map(([id, sides]) => [Number(id), Number(sides)])),
    usage: Number(record.usage),
  }
}

function entryOf(record: EntryRecord): CatalogueEntry {
  return { id: Number(record.id), code: record.code, abbreviation: record.abbreviation, labelVi: record.label_vi, labelEn: record.label_en, isActive: record.is_active, usage: Number(record.usage) }
}

function studyGameOf(record: StudyGameRecord): CatalogueStudyGame {
  return { id: Number(record.id), code: record.code, sortOrder: Number(record.sort_order), usage: Number(record.usage) }
}

function mediaRuleOf(record: MediaRuleRecord): CatalogueMediaRule {
  return { mimeType: record.mime_type, kind: record.kind, extension: record.extension, maxBytes: Number(record.max_bytes), sniffFormat: record.sniff_format, usage: Number(record.usage) }
}

export async function loadCatalogue(client: SupabaseClient): Promise<Catalogue> {
  const { data, error } = await client.rpc('fc_reference_list_catalogue')
  if (error) throw error
  const record = data as CatalogueRecord
  return {
    languages: record.languages.map(languageOf),
    partsOfSpeech: record.parts_of_speech.map(entryOf),
    genders: record.genders.map(entryOf),
    studyGames: (record.study_games ?? []).map(studyGameOf),
    mediaRules: (record.media_rules ?? []).map(mediaRuleOf),
  }
}

export async function saveMediaRule(client: SupabaseClient, input: MediaRuleInput): Promise<void> {
  const { error } = await client.rpc('fc_media_save_media_rule', { p_mime: input.mimeType, p_kind: input.kind, p_extension: input.extension, p_max_bytes: input.maxBytes, p_sniff_format: input.sniffFormat })
  if (error) throw error
}

export async function deleteMediaRule(client: SupabaseClient, mimeType: string): Promise<void> {
  const { error } = await client.rpc('fc_media_delete_media_rule', { p_mime: mimeType })
  if (error) throw error
}

export async function saveLanguage(client: SupabaseClient, input: LanguageInput): Promise<number> {
  const { data, error } = await client.rpc('fc_reference_save_language', {
    p_id: input.id,
    p_code: input.code,
    p_name: input.name,
    p_native_name: input.nativeName,
    p_iso639_1: input.iso6391,
    p_iso639_3: input.iso6393,
    p_locale: input.locale,
    p_text_direction: input.textDirection,
    p_kind: input.kind,
    p_sort_group: input.sortGroup,
    p_importance: input.importance,
    p_is_active: input.isActive,
  })
  if (error) throw error
  return Number(data)
}

export async function saveEntry(client: SupabaseClient, kind: EntryKind, input: EntryInput): Promise<number> {
  const { data, error } = await client.rpc(ENTRY_RPC[kind], {
    p_id: input.id,
    p_code: input.code,
    p_abbreviation: input.abbreviation,
    p_label_vi: input.labelVi,
    p_label_en: input.labelEn,
    p_is_active: input.isActive,
  })
  if (error) throw error
  return Number(data)
}

export async function setLanguageGenders(client: SupabaseClient, languageId: number, genderIds: readonly number[]): Promise<void> {
  const { error } = await client.rpc('fc_reference_set_language_genders', { p_language: languageId, p_genders: [...genderIds] })
  if (error) throw error
}
