import type { CatalogueMediaRule, MediaKind, MediaRuleInput, SniffFormat } from './catalogue'

export const MEDIA_KINDS: readonly MediaKind[] = ['image', 'audio', 'video', 'document']
export const MEDIA_LIMIT_MAX_BYTES = 524288000
const MEBIBYTE = 1048576

const SNIFF_FORMATS_BY_KIND: Readonly<Record<MediaKind, readonly SniffFormat[]>> = {
  image: ['png', 'jpeg', 'webp'],
  audio: ['mp3', 'wav', 'ogg', 'mp4', 'webm'],
  video: ['mp4', 'webm'],
  document: ['pdf'],
}

const MIME_TYPES_BY_FORMAT: Readonly<Record<SniffFormat, readonly string[]>> = {
  png: ['image/png'],
  jpeg: ['image/jpeg'],
  webp: ['image/webp'],
  mp3: ['audio/mpeg', 'audio/mp3'],
  wav: ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave'],
  ogg: ['audio/ogg'],
  mp4: ['audio/mp4', 'audio/x-m4a', 'video/mp4'],
  webm: ['audio/webm', 'video/webm'],
  pdf: ['application/pdf'],
}

const EXTENSIONS_BY_FORMAT: Readonly<Record<SniffFormat, readonly string[]>> = {
  png: ['png'],
  jpeg: ['jpg', 'jpeg'],
  webp: ['webp'],
  mp3: ['mp3'],
  wav: ['wav'],
  ogg: ['ogg', 'oga'],
  mp4: ['mp4', 'm4a'],
  webm: ['webm', 'weba'],
  pdf: ['pdf'],
}

const TOP_LEVEL_TYPE_OF_KIND: Readonly<Record<MediaKind, string>> = {
  image: 'image',
  audio: 'audio',
  video: 'video',
  document: 'application',
}

export interface MediaRuleDraft {
  existing: boolean
  mimeType: string
  kind: MediaKind
  extension: string
  sniffFormat: SniffFormat | ''
  limitMb: string
  storedMaxBytes: number | null
}

export type MediaRuleProblem = 'mimeType' | 'extension' | 'sniffFormat' | 'limit'

export type MediaRuleCheck = { ok: true; input: MediaRuleInput } | { ok: false; problems: readonly MediaRuleProblem[] }

export function sniffFormatsOf(kind: MediaKind): readonly SniffFormat[] {
  return SNIFF_FORMATS_BY_KIND[kind]
}

export function emptyMediaRuleDraft(): MediaRuleDraft {
  return { existing: false, mimeType: '', kind: 'image', extension: '', sniffFormat: '', limitMb: '5', storedMaxBytes: null }
}

function limitTextOf(bytes: number): string {
  return String(Math.round((bytes / MEBIBYTE) * 100) / 100)
}

export function mediaRuleDraftOf(rule: CatalogueMediaRule): MediaRuleDraft {
  return { existing: true, mimeType: rule.mimeType, kind: rule.kind, extension: rule.extension, sniffFormat: rule.sniffFormat, limitMb: limitTextOf(rule.maxBytes), storedMaxBytes: rule.maxBytes }
}

function isMimeTypeAllowed(mimeType: string, kind: MediaKind, sniffFormat: SniffFormat | ''): boolean {
  if (mimeType.split('/')[0] !== TOP_LEVEL_TYPE_OF_KIND[kind]) return false
  return sniffFormat === '' || MIME_TYPES_BY_FORMAT[sniffFormat].includes(mimeType)
}

function isExtensionAllowed(extension: string, sniffFormat: SniffFormat | ''): boolean {
  if (!/^[a-z0-9]{2,5}$/.test(extension)) return false
  return sniffFormat === '' || EXTENSIONS_BY_FORMAT[sniffFormat].includes(extension)
}

function draftLimitBytes(draft: MediaRuleDraft): number | null {
  if (draft.storedMaxBytes !== null && draft.limitMb.trim() === limitTextOf(draft.storedMaxBytes)) return draft.storedMaxBytes
  return limitBytes(draft.limitMb)
}

function limitBytes(text: string): number | null {
  const normalised = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(normalised)) return null
  const bytes = Math.round(Number(normalised) * MEBIBYTE)
  return bytes >= 1 && bytes <= MEDIA_LIMIT_MAX_BYTES ? bytes : null
}

export function checkMediaRuleDraft(draft: MediaRuleDraft): MediaRuleCheck {
  const problems: MediaRuleProblem[] = []
  const mimeType = draft.mimeType.trim()
  const extension = draft.extension.trim()
  const sniffFormat = draft.sniffFormat
  const maxBytes = draftLimitBytes(draft)
  if (!/^[a-z]+\/[a-z0-9.+-]{1,60}$/.test(mimeType) || !isMimeTypeAllowed(mimeType, draft.kind, sniffFormat)) problems.push('mimeType')
  if (!isExtensionAllowed(extension, sniffFormat)) problems.push('extension')
  if (sniffFormat === '' || !SNIFF_FORMATS_BY_KIND[draft.kind].includes(sniffFormat)) problems.push('sniffFormat')
  if (maxBytes === null) problems.push('limit')
  if (problems.length > 0 || maxBytes === null || sniffFormat === '') return { ok: false, problems }
  return { ok: true, input: { mimeType, kind: draft.kind, extension, maxBytes, sniffFormat } }
}

export function formatLimit(bytes: number, locale: string): string {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  return bytes >= MEBIBYTE ? `${number.format(bytes / MEBIBYTE)} MB` : `${number.format(bytes / 1024)} KB`
}
