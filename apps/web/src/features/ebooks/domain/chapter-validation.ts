import {
  checkNoReusedDeletedIds,
  checkTranslationKeyCoverage,
  diffExerciseSemantics,
  ebookChapterDocumentSchema,
  extractMediaAssetIds,
  findDuplicateItemIndexIssues,
  findReplayReferenceIssues,
  findUnexpectedLocalizedText,
  isCustomTypeIdInVolume,
  validateCustomBlockPayload,
  type EbookChapterDocument,
  type ExerciseSemanticViolation,
} from '@memox/ebook-templates/schema'

import { extractAudioTrackSlots, type AudioTrackSlotDraft } from './chapter-audio-slots'
import { findTranslationSourceFindings, normaliseLanguageKeys } from './translation-source-validation'

export type ChapterValidationIssue =
  | { kind: 'json_invalid'; detail: string }
  | { kind: 'translation_json_invalid'; lang: string }
  | { kind: 'schema_error'; path: string; detail: string }
  | { kind: 'template_mismatch'; actual: string; expected: string }
  | { kind: 'vietnamese_leak'; path: string; text: string }
  | { kind: 'exercise_version_violation'; violation: ExerciseSemanticViolation }
  | { kind: 'custom_payload_unregistered'; blockId: string; customTypeId: string; payloadVersion: number }
  | { kind: 'custom_payload_invalid'; blockId: string; customTypeId: string; detail: string }
  | { kind: 'reused_deleted_id'; id: string }
  | { kind: 'translation_key_malformed'; lang: string; keys: string }
  | { kind: 'translation_source_missing'; lang: string; keys: string }
  | { kind: 'translation_source_language_hidden'; lang: string }

export type ChapterValidationWarning =
  | { kind: 'translation_key_missing'; lang: string; keys: string; count: number }
  | { kind: 'translation_key_unexpected'; lang: string; keys: string; count: number }

export interface ChapterValidationInput {
  documentText: string
  translationTextsByKey: Readonly<Record<string, string>>
  expectedTemplateKey: string
  previousPublishedDoc: EbookChapterDocument | null
  previousPublishedTranslations?: Readonly<Record<string, Readonly<Record<string, string>>>>
  historicalDeletedIds?: ReadonlySet<string>
  visibleLanguageCodes?: ReadonlySet<string>
  languageCodeByKey?: Readonly<Record<string, string>>
}

export interface ChapterValidationResult {
  document: EbookChapterDocument | null
  translations: Record<string, Record<string, string>>
  mediaAssetIds: string[]
  audioTrackSlots: AudioTrackSlotDraft[]
  issues: ChapterValidationIssue[]
  warnings: ChapterValidationWarning[]
  canSave: boolean
  canPublish: boolean
}

function parseTranslationRecord(rawText: string): Record<string, string> | null {
  const trimmed = rawText.trim()
  if (trimmed === '') return {}
  try {
    const parsed: unknown = JSON.parse(trimmed)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    const map: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value !== 'string') return null
      map[key] = value
    }
    return map
  } catch {
    return null
  }
}

const KEY_PREVIEW_LIMIT = 5

const PUBLISH_ONLY_ISSUES: ReadonlySet<ChapterValidationIssue['kind']> = new Set([
  'exercise_version_violation',
  'translation_source_missing',
  'translation_source_language_hidden',
])

function previewKeys(keys: readonly string[]): string {
  const shown = keys.slice(0, KEY_PREVIEW_LIMIT).join(', ')
  return keys.length > KEY_PREVIEW_LIMIT ? `${shown}, …` : shown
}

function customPayloadIssues(doc: EbookChapterDocument): ChapterValidationIssue[] {
  const issues: ChapterValidationIssue[] = []
  for (const page of doc.pages) {
    for (const block of page.blocks) {
      if (block.kind !== 'custom') continue
      const { customTypeId, payloadVersion, data } = block.payload
      if (!isCustomTypeIdInVolume(customTypeId, doc.templateKey)) {
        issues.push({ kind: 'custom_payload_unregistered', blockId: block.blockId, customTypeId, payloadVersion })
        continue
      }
      const result = validateCustomBlockPayload(customTypeId, payloadVersion, data)
      if (result.status === 'unregistered') {
        issues.push({ kind: 'custom_payload_unregistered', blockId: block.blockId, customTypeId, payloadVersion })
      } else if (result.status === 'invalid') {
        issues.push({ kind: 'custom_payload_invalid', blockId: block.blockId, customTypeId, detail: result.issues.join('; ') })
      }
    }
  }
  return issues
}

function duplicateItemIndexIssues(
  doc: EbookChapterDocument,
  translations: Readonly<Record<string, Readonly<Record<string, string>>>>,
): ChapterValidationIssue[] {
  const explain = (prefix: string): string =>
    `item index "${prefix}" duplicates the number the template already renders; remove it from the data`
  const issues: ChapterValidationIssue[] = []
  for (const finding of findDuplicateItemIndexIssues(doc)) {
    issues.push({ kind: 'schema_error', path: finding.path, detail: explain(finding.prefix) })
  }
  for (const [lang, map] of Object.entries(translations)) {
    for (const finding of findDuplicateItemIndexIssues(doc, map)) {
      if (finding.source !== 'translation') continue
      issues.push({ kind: 'schema_error', path: `${lang}:${finding.path}`, detail: explain(finding.prefix) })
    }
  }
  return issues
}

function replayReferenceIssues(doc: EbookChapterDocument): ChapterValidationIssue[] {
  return findReplayReferenceIssues(doc).map((finding) => ({
    kind: 'schema_error',
    path: finding.path,
    detail:
      finding.reason === 'target_missing'
        ? `replayOf points at block "${finding.targetBlockId}", which is not in this chapter`
        : `replayOf points at block "${finding.targetBlockId}", which has no block-level audioCue to replay`,
  }))
}

function translationCoverageFindings(
  doc: EbookChapterDocument,
  translations: Readonly<Record<string, Record<string, string>>>,
  languageKeys: readonly string[],
): { issues: ChapterValidationIssue[]; warnings: ChapterValidationWarning[] } {
  const issues: ChapterValidationIssue[] = []
  const warnings: ChapterValidationWarning[] = []
  for (const lang of languageKeys) {
    const coverage = checkTranslationKeyCoverage(doc, translations[lang] ?? {})
    if (coverage.malformed.length > 0) {
      issues.push({ kind: 'translation_key_malformed', lang, keys: previewKeys(coverage.malformed) })
    }
    if (coverage.missing.length > 0) {
      warnings.push({ kind: 'translation_key_missing', lang, keys: previewKeys(coverage.missing), count: coverage.missing.length })
    }
    if (coverage.unexpected.length > 0) {
      warnings.push({ kind: 'translation_key_unexpected', lang, keys: previewKeys(coverage.unexpected), count: coverage.unexpected.length })
    }
  }
  return { issues, warnings }
}

export function validateChapterDraft(input: ChapterValidationInput): ChapterValidationResult {
  const issues: ChapterValidationIssue[] = []
  const translations: Record<string, Record<string, string>> = {}

  for (const [langKey, text] of Object.entries(input.translationTextsByKey)) {
    const parsedMap = parseTranslationRecord(text)
    if (parsedMap === null) {
      issues.push({ kind: 'translation_json_invalid', lang: langKey })
    } else if (Object.keys(parsedMap).length > 0) {
      translations[langKey] = parsedMap
    }
  }

  let parsedDoc: unknown
  try {
    parsedDoc = JSON.parse(input.documentText)
  } catch (error) {
    issues.push({
      kind: 'json_invalid',
      detail: error instanceof Error ? error.message : 'Invalid JSON',
    })
    return {
      document: null,
      translations,
      mediaAssetIds: [],
      audioTrackSlots: [],
      issues,
      warnings: [],
      canSave: false,
      canPublish: false,
    }
  }

  const checked = ebookChapterDocumentSchema.safeParse(parsedDoc)
  if (!checked.success) {
    for (const issue of checked.error.issues) {
      issues.push({
        kind: 'schema_error',
        path: issue.path.length > 0 ? issue.path.join('.') : '$',
        detail: issue.message,
      })
    }
    return {
      document: null,
      translations,
      mediaAssetIds: [],
      audioTrackSlots: [],
      issues,
      warnings: [],
      canSave: false,
      canPublish: false,
    }
  }

  const doc = checked.data
  if (doc.templateKey !== input.expectedTemplateKey) {
    issues.push({
      kind: 'template_mismatch',
      actual: doc.templateKey,
      expected: input.expectedTemplateKey,
    })
  }

  for (const leak of findUnexpectedLocalizedText(doc)) {
    issues.push({ kind: 'vietnamese_leak', path: leak.path, text: leak.text })
  }

  issues.push(...duplicateItemIndexIssues(doc, translations))
  issues.push(...replayReferenceIssues(doc))

  if (input.previousPublishedDoc !== null) {
    const semanticTranslations = {
      previous: input.previousPublishedTranslations,
      next: normaliseLanguageKeys(translations, input.languageCodeByKey ?? {}),
    }
    for (const violation of diffExerciseSemantics(input.previousPublishedDoc, doc, semanticTranslations)) {
      issues.push({ kind: 'exercise_version_violation', violation })
    }
  }

  issues.push(...customPayloadIssues(doc))

  if (input.historicalDeletedIds !== undefined && input.historicalDeletedIds.size > 0) {
    for (const id of checkNoReusedDeletedIds(input.historicalDeletedIds, doc)) {
      issues.push({ kind: 'reused_deleted_id', id })
    }
  }

  const coverage = translationCoverageFindings(doc, translations, Object.keys(input.translationTextsByKey))
  issues.push(...coverage.issues)
  const sourceFindings = findTranslationSourceFindings(
    doc,
    normaliseLanguageKeys(translations, input.languageCodeByKey ?? {}),
    input.visibleLanguageCodes,
  )
  for (const gap of sourceFindings.missing) {
    issues.push({ kind: 'translation_source_missing', lang: gap.lang, keys: previewKeys(gap.keys) })
  }
  for (const lang of sourceFindings.hiddenLanguages) issues.push({ kind: 'translation_source_language_hidden', lang })
  for (const gap of sourceFindings.misplaced) {
    coverage.warnings.push({ kind: 'translation_key_unexpected', lang: gap.lang, keys: previewKeys(gap.keys), count: gap.keys.length })
  }

  const mediaAssetIds = extractMediaAssetIds(doc)
  const audioTrackSlots = extractAudioTrackSlots(doc)

  const hasSaveBlocker = issues.some((issue) => !PUBLISH_ONLY_ISSUES.has(issue.kind))
  const hasPublishBlocker = issues.length > 0

  return {
    document: doc,
    translations,
    mediaAssetIds,
    audioTrackSlots,
    issues,
    warnings: coverage.warnings,
    canSave: !hasSaveBlocker,
    canPublish: !hasPublishBlocker,
  }
}
