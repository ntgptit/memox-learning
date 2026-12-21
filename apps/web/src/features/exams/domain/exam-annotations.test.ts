import { describe, expect, it } from 'vitest'

import { addHighlight, emptyAnnotations, isEliminated, MAX_HIGHLIGHTS_PER_SCOPE, parseAnnotations, removeHighlight, segmentTextWithHighlights, toggleEliminated } from './exam-annotations'
import { canPlayAudio, strictAudioPlayLimit } from './strict-mock'

describe('eliminated options', () => {
  it('toggles an option on and off without touching the input', () => {
    const start = emptyAnnotations()
    const once = toggleEliminated(start, 'q1', 3)
    const twice = toggleEliminated(toggleEliminated(once, 'q1', 1), 'q1', 3)
    expect(isEliminated(start, 'q1', 3)).toBe(false)
    expect(isEliminated(once, 'q1', 3)).toBe(true)
    expect(twice.eliminated).toEqual({ q1: [1] })
    expect(toggleEliminated(twice, 'q1', 1).eliminated).toEqual({})
  })

  it('ignores an index that is not a whole number', () => {
    const start = emptyAnnotations()
    expect(toggleEliminated(start, 'q1', 1.5)).toBe(start)
  })
})

describe('highlights', () => {
  it('rejects an empty or reversed span', () => {
    const start = emptyAnnotations()
    expect(addHighlight(start, 'g1', 4, 4, 'warm')).toBe(start)
    expect(addHighlight(start, 'g1', 5, 2, 'warm')).toBe(start)
    expect(addHighlight(start, 'g1', -1, 2, 'warm')).toBe(start)
  })

  it('merges touching spans of one tone and cuts a span of another tone', () => {
    let annotations = addHighlight(emptyAnnotations(), 'g1', 0, 5, 'warm', 'a')
    annotations = addHighlight(annotations, 'g1', 10, 15, 'warm', 'b')
    annotations = addHighlight(annotations, 'g1', 4, 11, 'warm', 'c')
    expect(annotations.highlights.g1).toEqual([{ id: 'c', start: 0, end: 15, tone: 'warm' }])
    annotations = addHighlight(annotations, 'g1', 5, 8, 'cool', 'd')
    expect(annotations.highlights.g1?.map((h) => [h.start, h.end, h.tone])).toEqual([
      [0, 5, 'warm'],
      [5, 8, 'cool'],
      [8, 15, 'warm'],
    ])
  })

  it('caps the highlights of one scope', () => {
    let annotations = emptyAnnotations()
    for (let i = 0; i < MAX_HIGHLIGHTS_PER_SCOPE; i += 1) annotations = addHighlight(annotations, 'g1', i * 3, i * 3 + 1, 'warm', `h${i}`)
    expect(annotations.highlights.g1).toHaveLength(MAX_HIGHLIGHTS_PER_SCOPE)
    expect(addHighlight(annotations, 'g1', 1000, 1001, 'warm')).toBe(annotations)
  })

  it('removes a highlight by id and drops an empty scope', () => {
    const annotations = addHighlight(emptyAnnotations(), 'g1', 0, 2, 'cool', 'x')
    expect(removeHighlight(annotations, 'g1', 'missing')).toBe(annotations)
    expect(removeHighlight(annotations, 'g1', 'x').highlights).toEqual({})
  })

  it('splits text into plain and highlighted segments in order', () => {
    const text = 'abcdefghij'
    const segments = segmentTextWithHighlights(text, [
      { id: 'b', start: 6, end: 20, tone: 'cool' },
      { id: 'a', start: 2, end: 4, tone: 'warm' },
    ])
    expect(segments.map((s) => [s.text, s.highlight?.id ?? null])).toEqual([
      ['ab', null],
      ['cd', 'a'],
      ['ef', null],
      ['ghij', 'b'],
    ])
    expect(segments.map((s) => s.text).join('')).toBe(text)
    expect(segmentTextWithHighlights('', [])).toEqual([])
    expect(segmentTextWithHighlights('xy', undefined)).toEqual([{ text: 'xy', highlight: null }])
  })

  it('keeps only valid entries when reading stored annotations', () => {
    expect(parseAnnotations(null)).toEqual(emptyAnnotations())
    expect(
      parseAnnotations({
        eliminated: { q1: [2, 'x', 2, 1], q2: 'bad' },
        highlights: { g1: [{ id: 'a', start: 0, end: 3, tone: 'warm' }, { id: 'b', start: 3, end: 1, tone: 'warm' }, { id: 'c', start: 0, end: 1, tone: 'red' }] },
      }),
    ).toEqual({ eliminated: { q1: [1, 2] }, highlights: { g1: [{ id: 'a', start: 0, end: 3, tone: 'warm' }] } })
  })
})

describe('strict mock audio', () => {
  it('limits plays only for a strict mock attempt', () => {
    expect(strictAudioPlayLimit('mock', true)).toBe(2)
    expect(strictAudioPlayLimit('mock', false)).toBeNull()
    expect(strictAudioPlayLimit('practice', true)).toBeNull()
    expect(canPlayAudio(1, 2)).toBe(true)
    expect(canPlayAudio(2, 2)).toBe(false)
    expect(canPlayAudio(99, null)).toBe(true)
  })
})
