import type { EbookChapterDocument } from '@memox/ebook-templates/schema'

export interface CandidateHashInput {
  schemaVersion: number
  minTemplateVersion: string
  document: EbookChapterDocument
  translations: Readonly<Record<string, Readonly<Record<string, string>>>>
  mediaAssetIds: readonly string[]
}

function canonicalValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalValue)
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {}
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    for (const [key, entry] of entries) {
      if (entry !== undefined) sorted[key] = canonicalValue(entry)
    }
    return sorted
  }
  return value
}

export function canonicalizeJson(value: unknown): string {
  return JSON.stringify(canonicalValue(value))
}

export async function computeCandidateHash(input: CandidateHashInput): Promise<string> {
  const canonical = canonicalizeJson({
    schemaVersion: input.schemaVersion,
    minTemplateVersion: input.minTemplateVersion,
    document: input.document,
    translations: input.translations,
    mediaAssetIds: [...input.mediaAssetIds].sort(),
  })
  const bytes = new TextEncoder().encode(canonical)
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}
