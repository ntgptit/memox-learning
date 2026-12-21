import type { ZodType } from 'zod'

import { CUSTOM_TYPE_ID_REGEX } from './ids.ts'

export interface CustomBlockValidatorEntry {
  customTypeId: string
  payloadVersion: number
  schema: ZodType<Record<string, unknown>>
}

const validators = new Map<string, CustomBlockValidatorEntry>()
const aliases = new Map<string, string>()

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
}
