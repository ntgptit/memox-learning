import { z } from 'zod'

export const TEMPLATE_KEY_REGEX = /^[a-z0-9-]+(?:\/[a-z0-9-]+)(?:@[a-z0-9._-]+)?$/
export const CUSTOM_TYPE_ID_REGEX = /^[a-z0-9-]+\/[a-z0-9-]+:[a-z0-9-]+$/
export const SCOPED_ID_REGEX = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/

export const templateKeySchema = z
  .string()
  .regex(TEMPLATE_KEY_REGEX, 'templateKey must follow "<series>/<volume>[@<edition>]"')

export const customTypeIdSchema = z
  .string()
  .regex(CUSTOM_TYPE_ID_REGEX, 'customTypeId must follow "<series>/<volume>:<name>"')

export const scopedIdSchema = z
  .string()
  .regex(SCOPED_ID_REGEX, 'Scoped identifier must be 1-120 safe identifier characters')

export const mediaAssetIdSchema = z.string().min(1).max(128)

export type TranslationScope =
  | 'chapter'
  | 'block'
  | 'item'
  | 'line'
  | 'vocab'
  | 'note'
  | 'prompt'
  | 'explain'
  | 'itemPrompt'
  | 'translationSource'
  | 'groupPrompt'
  | 'groupAlt'
  | 'partPrompt'
  | 'chartCategory'
  | 'chartSeries'
  | 'chartCaptionBadge'
  | 'rowGroup'
  | 'columnGroup'
  | 'cell'
  | 'footnote'
  | 'badge'
  | 'label'
  | 'caption'
  | 'alt'
  | 'custom'

export const translationKey = {
  /** Title of the chapter in the table of contents. The printed title lives outside the document, so no language has to carry it. */
  chapterTitle: 'chapter:title',
  block: (blockId: string): `block:${string}` => `block:${blockId}`,
  item: (itemId: string): `item:${string}` => `item:${itemId}`,
  line: (lineId: string): `line:${string}` => `line:${lineId}`,
  vocab: (vocabId: string): `vocab:${string}` => `vocab:${vocabId}`,
  note: (blockId: string): `note:${string}` => `note:${blockId}`,
  prompt: (blockId: string): `prompt:${string}` => `prompt:${blockId}`,
  explain: (blockId: string): `explain:${string}` => `explain:${blockId}`,
  itemPrompt: (blockId: string, itemId: string): `itemPrompt:${string}:${string}` => `itemPrompt:${blockId}:${itemId}`,
  translationSource: (blockId: string, itemId: string): `translationSource:${string}:${string}` =>
    `translationSource:${blockId}:${itemId}`,
  groupPrompt: (blockId: string, groupId: string): `groupPrompt:${string}:${string}` => `groupPrompt:${blockId}:${groupId}`,
  groupAlt: (blockId: string, groupId: string): `groupAlt:${string}:${string}` => `groupAlt:${blockId}:${groupId}`,
  partPrompt: (blockId: string, partId: string): `partPrompt:${string}:${string}` => `partPrompt:${blockId}:${partId}`,
  chartCategory: (blockId: string, categoryId: string): `chartCategory:${string}:${string}` => `chartCategory:${blockId}:${categoryId}`,
  chartSeries: (blockId: string, seriesId: string): `chartSeries:${string}:${string}` => `chartSeries:${blockId}:${seriesId}`,
  chartCaptionBadge: (blockId: string): `chartCaptionBadge:${string}` => `chartCaptionBadge:${blockId}`,
  rowGroup: (blockId: string, group: string): `rowGroup:${string}:${string}` => `rowGroup:${blockId}:${group}`,
  columnGroup: (blockId: string, index: number | string): `columnGroup:${string}:${string}` => `columnGroup:${blockId}:${String(index)}`,
  cell: (blockId: string, cellId: string): `cell:${string}:${string}` => `cell:${blockId}:${cellId}`,
  footnote: (blockId: string): `footnote:${string}` => `footnote:${blockId}`,
  badge: (blockId: string): `badge:${string}` => `badge:${blockId}`,
  label: (blockId: string): `label:${string}` => `label:${blockId}`,
  caption: (blockId: string): `caption:${string}` => `caption:${blockId}`,
  alt: (blockId: string): `alt:${string}` => `alt:${blockId}`,
  customField: (blockId: string, field: string): `custom:${string}:${string}` => `custom:${blockId}:${field}`,
} as const

const TRANSLATION_SCOPES: ReadonlySet<string> = new Set<TranslationScope>([
  'chapter',
  'block',
  'item',
  'line',
  'vocab',
  'note',
  'prompt',
  'explain',
  'itemPrompt',
  'translationSource',
  'groupPrompt',
  'groupAlt',
  'partPrompt',
  'chartCategory',
  'chartSeries',
  'chartCaptionBadge',
  'rowGroup',
  'columnGroup',
  'cell',
  'footnote',
  'badge',
  'label',
  'caption',
  'alt',
  'custom',
])

function isValidCompositeId(id: string): boolean {
  let idx = id.indexOf(':')
  while (idx !== -1) {
    const left = id.slice(0, idx)
    const right = id.slice(idx + 1)
    if (SCOPED_ID_REGEX.test(left) && SCOPED_ID_REGEX.test(right)) return true
    idx = id.indexOf(':', idx + 1)
  }
  return false
}

export function parseTranslationKey(key: string): { scope: TranslationScope; id: string } | null {
  const colonIndex = key.indexOf(':')
  if (colonIndex <= 0) return null
  const scope = key.slice(0, colonIndex)
  const id = key.slice(colonIndex + 1)
  if (!id || !TRANSLATION_SCOPES.has(scope)) return null
  if (
    scope === 'itemPrompt' ||
    scope === 'translationSource' ||
    scope === 'groupPrompt' ||
    scope === 'groupAlt' ||
    scope === 'partPrompt' ||
    scope === 'chartCategory' ||
    scope === 'chartSeries' ||
    scope === 'rowGroup' ||
    scope === 'columnGroup' ||
    scope === 'cell' ||
    scope === 'custom'
  ) {
    return isValidCompositeId(id) ? { scope, id } : null
  }
  if (!SCOPED_ID_REGEX.test(id)) return null
  return { scope: scope as TranslationScope, id }
}
