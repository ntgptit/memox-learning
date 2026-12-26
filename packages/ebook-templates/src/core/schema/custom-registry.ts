import type { ZodType } from 'zod'

import { CUSTOM_TYPE_ID_REGEX } from './ids.ts'

/** The data of a custom block as Core holds it: not validated, so every reader takes each field as unknown. */
export type CustomBlockData = Readonly<Record<string, unknown>>

/** An id a custom block declares inside its data. */
export interface CustomBlockIdRef {
  readonly scope: 'line' | 'cue'
  readonly id: string
  /** Where the id is written, from the data of the block. */
  readonly path: ReadonlyArray<string | number>
}

/** A chart a custom block holds inside its data. */
export interface CustomBlockEmbeddedChart {
  /** The chart is addressed as `<blockId>-<idSuffix>` wherever a chart block is addressed by its blockId. */
  readonly idSuffix: string
  /** Where the chart stands, from the data of the block. */
  readonly path: ReadonlyArray<string | number>
  /** What Core reads of the chart; null where the data names a chart and holds none. */
  readonly chart: {
    readonly sourceNote?: string
    readonly captionBadge?: string
    readonly categoryIds: readonly string[]
    readonly seriesIds: readonly string[]
  } | null
}

/**
 * What Core must know of a custom block without drawing it. The series declares it where it registers the block, so that Core names no
 * book. `revealPolicy` and `ownerHint` hold for the type, whatever the version of the payload; the other readers hold for the payload
 * version they are registered with.
 */
export interface CustomBlockDescriptor {
  /** `after-check`: the reader sees the block only once the exercise that owns it on the page is checked. Default `always`. */
  readonly revealPolicy?: 'always' | 'after-check'
  /** For an `after-check` block: the heading the print sets on it and the lines under it, from which Core reads the item that owns it. */
  readonly ownerHint?: (data: CustomBlockData) => { readonly heading: string; readonly lines: readonly string[] }
  /** The line and cue ids the data declares, in the order of the print; they are unique in the chapter like those of any block. */
  readonly referencedIdsAndCues?: (data: CustomBlockData) => readonly CustomBlockIdRef[]
  /** Every text of the print the data holds; Core reads the inline anchors of each. */
  readonly printedTexts?: (data: CustomBlockData) => readonly string[]
  /** The charts the data holds. */
  readonly embeddedCharts?: (data: CustomBlockData) => readonly CustomBlockEmbeddedChart[]
  /** The translation keys of the data beyond the block and its fields, built with `translationKey`. */
  readonly translationKeys?: (data: CustomBlockData) => readonly string[]
}

export interface CustomBlockValidatorEntry {
  customTypeId: string
  payloadVersion: number
  schema: ZodType<Record<string, unknown>>
  descriptor?: CustomBlockDescriptor
}

const validators = new Map<string, CustomBlockValidatorEntry>()
const aliases = new Map<string, string>()
const afterCheckDescriptors = new Map<string, CustomBlockDescriptor>()

function validatorKey(customTypeId: string, payloadVersion: number): string {
  return `${customTypeId}@v${payloadVersion}`
}

export function registerCustomBlockValidator(entry: CustomBlockValidatorEntry): void {
  if (!CUSTOM_TYPE_ID_REGEX.test(entry.customTypeId)) {
    throw new Error(`Invalid customTypeId "${entry.customTypeId}"`)
  }
  if (!Number.isInteger(entry.payloadVersion) || entry.payloadVersion < 1) {
    throw new Error(`Invalid payloadVersion ${entry.payloadVersion}`)
  }
  validators.set(validatorKey(entry.customTypeId, entry.payloadVersion), entry)
  if (entry.descriptor?.revealPolicy === 'after-check') afterCheckDescriptors.set(entry.customTypeId, entry.descriptor)
}

export function registerCustomBlockAlias(aliasTypeId: string, targetTypeId: string): void {
  if (!CUSTOM_TYPE_ID_REGEX.test(aliasTypeId)) {
    throw new Error(`Invalid alias customTypeId "${aliasTypeId}"`)
  }
  if (!CUSTOM_TYPE_ID_REGEX.test(targetTypeId)) {
    throw new Error(`Invalid target customTypeId "${targetTypeId}"`)
  }
  if (aliasTypeId === targetTypeId) {
    throw new Error(`customTypeId "${aliasTypeId}" cannot alias itself`)
  }
  if (aliases.has(targetTypeId)) {
    throw new Error(`Alias target "${targetTypeId}" is itself an alias`)
  }
  aliases.set(aliasTypeId, targetTypeId)
}

export function resolveCustomBlockTypeId(customTypeId: string): string {
  return aliases.get(customTypeId) ?? customTypeId
}

export function customTypeIdNamespace(customTypeId: string): string {
  const separator = customTypeId.indexOf(':')
  return separator === -1 ? '' : customTypeId.slice(0, separator)
}

export function isCustomTypeIdInVolume(customTypeId: string, templateKey: string): boolean {
  return customTypeIdNamespace(customTypeId) === templateKey
}

export function resolveCustomBlockRenderer<T>(
  renderers: Readonly<Record<string, T>> | undefined,
  customTypeId: string,
  templateKey?: string,
): T | undefined {
  if (renderers === undefined) return undefined
  if (templateKey !== undefined && !isCustomTypeIdInVolume(customTypeId, templateKey)) return undefined
  const direct = renderers[customTypeId]
  if (direct !== undefined) return direct
  const target = resolveCustomBlockTypeId(customTypeId)
  const byTarget = renderers[target]
  if (byTarget !== undefined) return byTarget
  for (const [key, renderer] of Object.entries(renderers)) {
    if (resolveCustomBlockTypeId(key) === target) return renderer
  }
  return undefined
}

export function getCustomBlockValidator(customTypeId: string, payloadVersion: number): CustomBlockValidatorEntry | undefined {
  const direct = validators.get(validatorKey(customTypeId, payloadVersion))
  if (direct) return direct
  const target = aliases.get(customTypeId)
  if (target === undefined) return undefined
  return validators.get(validatorKey(target, payloadVersion))
}

export function getCustomBlockDescriptor(customTypeId: string, payloadVersion: number): CustomBlockDescriptor | undefined {
  return getCustomBlockValidator(customTypeId, payloadVersion)?.descriptor
}

/** When the reader may see a custom block of this type. A type nobody described is always shown. */
export function customBlockRevealPolicy(customTypeId: string): 'always' | 'after-check' {
  return afterCheckDescriptors.has(resolveCustomBlockTypeId(customTypeId)) ? 'after-check' : 'always'
}

/** The heading and the lines of an `after-check` block; null for a block that is always shown or that declares none. */
export function customBlockOwnerHint(customTypeId: string, data: CustomBlockData): { heading: string; lines: readonly string[] } | null {
  return afterCheckDescriptors.get(resolveCustomBlockTypeId(customTypeId))?.ownerHint?.(data) ?? null
}

export function validateCustomBlockPayload(
  customTypeId: string,
  payloadVersion: number,
  data: Record<string, unknown>,
): { status: 'valid'; data: Record<string, unknown> } | { status: 'unregistered' } | { status: 'invalid'; issues: string[] } {
  const entry = getCustomBlockValidator(customTypeId, payloadVersion)
  if (!entry) return { status: 'unregistered' }
  const result = entry.schema.safeParse(data)
  if (result.success) return { status: 'valid', data: result.data }
  return {
    status: 'invalid',
    issues: result.error.issues.map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`),
  }
}

export function clearCustomBlockValidators(): void {
  validators.clear()
  aliases.clear()
  afterCheckDescriptors.clear()
}
