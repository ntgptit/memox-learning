import type { EbookChapterDocument } from '@memox/ebook-templates/schema'

export interface AudioTrackSlotDraft {
  track_key: string
  label: string
}

function walkAudioCues(value: unknown, seen: Map<string, string>): void {
  if (Array.isArray(value)) {
    for (const item of value) walkAudioCues(item, seen)
    return
  }
  if (value === null || typeof value !== 'object') return
  const record = value as Record<string, unknown>
  if (typeof record.cueId === 'string' && typeof record.trackKey === 'string') {
    const key = record.trackKey.trim()
    const label = typeof record.label === 'string' ? record.label.trim() : ''
    if (key !== '') {
      const existing = seen.get(key)
      if (existing === undefined || (existing === '' && label !== '')) {
        seen.set(key, label)
      }
    }
  }
  for (const entry of Object.values(record)) {
    walkAudioCues(entry, seen)
  }
}

export function extractAudioTrackSlots(doc: EbookChapterDocument): AudioTrackSlotDraft[] {
  const seen = new Map<string, string>()
  walkAudioCues(doc.pages, seen)
  return [...seen.entries()].map(([track_key, label]) => ({ track_key, label }))
}

function normalizeTrackKey(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function normalizeTrackStem(input: string): string {
  const withoutExt = input.replace(/\.[^.]+$/, '')
  return normalizeTrackKey(withoutExt)
}

export function matchAudioFilesToSlots(
  files: readonly File[],
  slots: readonly { trackKey: string }[],
): { matched: Array<{ trackKey: string; file: File }>; unmatched: File[] } {
  const slotByStem = new Map<string, string>()
  for (const slot of slots) {
    const stem = normalizeTrackKey(slot.trackKey)
    if (stem !== '' && !slotByStem.has(stem)) slotByStem.set(stem, slot.trackKey)
  }
  const matched: Array<{ trackKey: string; file: File }> = []
  const unmatched: File[] = []
  for (const file of files) {
    const stem = normalizeTrackStem(file.name)
    const trackKey = slotByStem.get(stem)
    if (trackKey !== undefined) matched.push({ trackKey, file })
    else unmatched.push(file)
  }
  return { matched, unmatched }
}

