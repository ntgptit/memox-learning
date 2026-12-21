export type MediaKind = 'audio' | 'image' | 'document' | 'video'

export function byFileName(a: { name: string }, b: { name: string }): number {
  return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
}

export interface MediaRef {
  id: string
  name: string
  kind: MediaKind
  status: 'draft' | 'published'
}

export interface MediaRule {
  mimeType: string
  kind: MediaKind
  extension: string
  maxBytes: number
}

const MIB = 1024 * 1024

export type FileProblem = 'type' | 'size' | 'empty'

export function kindOfMime(rules: readonly MediaRule[], mime: string): MediaKind | null {
  return rules.find((rule) => rule.mimeType === mime)?.kind ?? null
}

export function fileProblem(rules: readonly MediaRule[], file: Pick<File, 'type' | 'size'>): FileProblem | null {
  const rule = rules.find((candidate) => candidate.mimeType === file.type)
  if (rule === undefined) return 'type'
  if (file.size <= 0) return 'empty'
  if (file.size > rule.maxBytes) return 'size'
  return null
}

export function acceptOf(rules: readonly MediaRule[]): string {
  return rules.map((rule) => rule.mimeType).join(',')
}

export function limitsInMb(rules: readonly MediaRule[]): Record<MediaKind, number> {
  const limits: Record<MediaKind, number> = { audio: 0, image: 0, document: 0, video: 0 }
  for (const rule of rules) limits[rule.kind] = Math.max(limits[rule.kind], Math.floor(rule.maxBytes / MIB))
  return limits
}

