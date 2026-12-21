import { z } from 'zod'

export type HighlightTone = 'warm' | 'cool'

export interface TextHighlight {
  id: string
  start: number
  end: number
  tone: HighlightTone
}

export interface AttemptAnnotations {
  eliminated: Record<string, number[]>
  highlights: Record<string, TextHighlight[]>
}

export interface HighlightSegment {
  text: string
  highlight: TextHighlight | null
}

export const MAX_HIGHLIGHTS_PER_SCOPE = 50

export function emptyAnnotations(): AttemptAnnotations {
  return { eliminated: {}, highlights: {} }
}

export function isEliminated(annotations: AttemptAnnotations, questionRef: string, optionIndex: number): boolean {
  return annotations.eliminated[questionRef]?.includes(optionIndex) === true
}

export function toggleEliminated(annotations: AttemptAnnotations, questionRef: string, optionIndex: number): AttemptAnnotations {
  if (!Number.isInteger(optionIndex)) return annotations
  const current = annotations.eliminated[questionRef] ?? []
  const next = current.includes(optionIndex) ? current.filter((value) => value !== optionIndex) : [...current, optionIndex].toSorted((a, b) => a - b)
  const eliminated = { ...annotations.eliminated }
  if (next.length === 0) delete eliminated[questionRef]
  else eliminated[questionRef] = next
  return { ...annotations, eliminated }
}

function newHighlightId(start: number, end: number): string {
  const random = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Math.random().toString(36).slice(2)
  return `h-${start}-${end}-${random}`
}

function mergeHighlights(existing: readonly TextHighlight[], added: TextHighlight): TextHighlight[] {
  let start = added.start
  let end = added.end
  const absorbed = new Set<TextHighlight>()
  let grew = true
  while (grew) {
    grew = false
    for (const highlight of existing) {
      if (absorbed.has(highlight) || highlight.tone !== added.tone || highlight.start > end || highlight.end < start) continue
      absorbed.add(highlight)
      start = Math.min(start, highlight.start)
      end = Math.max(end, highlight.end)
      grew = true
    }
  }
  const merged: TextHighlight[] = []
  for (const highlight of existing) {
    if (absorbed.has(highlight)) continue
    if (highlight.end <= start || highlight.start >= end) {
      merged.push(highlight)
      continue
    }
    if (highlight.start < start) merged.push({ ...highlight, end: start, id: `${highlight.id}:a` })
    if (highlight.end > end) merged.push({ ...highlight, start: end, id: `${highlight.id}:b` })
  }
  merged.push({ ...added, start, end })
  return merged.toSorted((a, b) => a.start - b.start || a.end - b.end)
}

export function addHighlight(annotations: AttemptAnnotations, scopeKey: string, start: number, end: number, tone: HighlightTone, id: string = newHighlightId(start, end)): AttemptAnnotations {
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end) return annotations
  const existing = annotations.highlights[scopeKey] ?? []
  const merged = mergeHighlights(existing, { id, start, end, tone })
  if (merged.length > MAX_HIGHLIGHTS_PER_SCOPE) return annotations
  return { ...annotations, highlights: { ...annotations.highlights, [scopeKey]: merged } }
}

export function removeHighlight(annotations: AttemptAnnotations, scopeKey: string, id: string): AttemptAnnotations {
  const existing = annotations.highlights[scopeKey]
  if (existing === undefined || !existing.some((highlight) => highlight.id === id)) return annotations
  const next = existing.filter((highlight) => highlight.id !== id)
  const highlights = { ...annotations.highlights }
  if (next.length === 0) delete highlights[scopeKey]
  else highlights[scopeKey] = next
  return { ...annotations, highlights }
}

export function segmentTextWithHighlights(text: string, highlights: readonly TextHighlight[] | undefined): HighlightSegment[] {
  if (text === '') return []
  const spans = (highlights ?? [])
    .map((highlight) => ({ ...highlight, start: Math.max(0, highlight.start), end: Math.min(text.length, highlight.end) }))
    .filter((highlight) => highlight.start < highlight.end)
    .toSorted((a, b) => a.start - b.start || a.end - b.end)
  const segments: HighlightSegment[] = []
  let cursor = 0
  for (const span of spans) {
    if (span.end <= cursor) continue
    const start = Math.max(span.start, cursor)
    if (start > cursor) segments.push({ text: text.slice(cursor, start), highlight: null })
    segments.push({ text: text.slice(start, span.end), highlight: span })
    cursor = span.end
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), highlight: null })
  return segments
}

export function parseAnnotations(raw: unknown): AttemptAnnotations {
  if (typeof raw !== 'object' || raw === null) return emptyAnnotations()
  const source = raw as { eliminated?: unknown; highlights?: unknown }
  const eliminated: Record<string, number[]> = {}
  if (typeof source.eliminated === 'object' && source.eliminated !== null) {
    for (const [ref, value] of Object.entries(source.eliminated)) {
      if (!Array.isArray(value)) continue
      const indices = value.filter((item): item is number => Number.isInteger(item))
      if (indices.length > 0) eliminated[ref] = [...new Set(indices)].toSorted((a, b) => a - b)
    }
  }
  const highlights: Record<string, TextHighlight[]> = {}
  if (typeof source.highlights === 'object' && source.highlights !== null) {
    for (const [scope, value] of Object.entries(source.highlights)) {
      if (!Array.isArray(value)) continue
      const valid = value.filter(isTextHighlight).slice(0, MAX_HIGHLIGHTS_PER_SCOPE)
      if (valid.length > 0) highlights[scope] = valid
    }
  }
  return { eliminated, highlights }
}

const textHighlight = z
  .object({ id: z.string(), start: z.int().nonnegative(), end: z.int(), tone: z.enum(['warm', 'cool']) })
  .refine((item) => item.start < item.end)

function isTextHighlight(value: unknown): value is TextHighlight {
  return textHighlight.safeParse(value).success
}
