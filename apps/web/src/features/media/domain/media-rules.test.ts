import { describe, expect, it } from 'vitest'

import { acceptOf, byFileName, fileProblem, kindOfMime, limitsInMb, type MediaRule } from './media-rules'

const MIB = 1024 * 1024
const RULES: MediaRule[] = [
  { mimeType: 'audio/mpeg', kind: 'audio', extension: 'mp3', maxBytes: 20 * MIB },
  { mimeType: 'image/png', kind: 'image', extension: 'png', maxBytes: 5 * MIB },
  { mimeType: 'application/pdf', kind: 'document', extension: 'pdf', maxBytes: 10 * MIB },
  { mimeType: 'video/mp4', kind: 'video', extension: 'mp4', maxBytes: 100 * MIB },
]

describe('media rules', () => {
  it('knows the allowed types from the rules the server sent, and not gif or html', () => {
    expect(kindOfMime(RULES, 'audio/mpeg')).toBe('audio')
    expect(kindOfMime(RULES, 'video/mp4')).toBe('video')
    expect(kindOfMime(RULES, 'image/gif')).toBeNull()
    expect(kindOfMime(RULES, 'text/html')).toBeNull()
    expect(kindOfMime([], 'audio/mpeg')).toBeNull()
  })

  it('refuses a wrong type, an empty file and one over the limit of its own type', () => {
    expect(fileProblem(RULES, { type: 'image/gif', size: 10 })).toBe('type')
    expect(fileProblem(RULES, { type: 'audio/mpeg', size: 0 })).toBe('empty')
    expect(fileProblem(RULES, { type: 'image/png', size: 5 * MIB + 1 })).toBe('size')
    expect(fileProblem(RULES, { type: 'audio/mpeg', size: 5 * MIB + 1 })).toBeNull()
    expect(fileProblem(RULES, { type: 'video/mp4', size: 100 * MIB })).toBeNull()
    expect(fileProblem(RULES, { type: 'video/mp4', size: 100 * MIB + 1 })).toBe('size')
  })

  it('follows a changed limit without a code change', () => {
    const raised = RULES.map((rule) => (rule.kind === 'image' ? { ...rule, maxBytes: 8 * MIB } : rule))
    expect(fileProblem(raised, { type: 'image/png', size: 6 * MIB })).toBeNull()
    expect(limitsInMb(raised).image).toBe(8)
  })

  it('builds the accept list and the per-kind limits', () => {
    expect(acceptOf(RULES)).toBe('audio/mpeg,image/png,application/pdf,video/mp4')
    expect(limitsInMb(RULES)).toEqual({ audio: 20, image: 5, document: 10, video: 100 })
  })
})

describe('byFileName', () => {
  it('sorts file names as numbered', () => {
    expect([{ name: 'tranh-10.png' }, { name: 'tranh-2.png' }, { name: 'Tranh-1.png' }].sort(byFileName).map((file) => file.name)).toEqual(['Tranh-1.png', 'tranh-2.png', 'tranh-10.png'])
  })
})
