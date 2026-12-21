import { describe, expect, it } from 'vitest'

import { findOccurrences, overlapsAny, sentenceAround, shiftTerms, termsFromValue, type EditorTerm } from './story-glossary'

const term = (id: string, start: number, length: number): EditorTerm => ({
  id, start, length, meanings: { 900: 'm' }, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: false,
})

describe('termsFromValue', () => {
  it('keeps the terms that fit the text, manual over deck where they overlap (STY-57)', () => {
    const terms = termsFromValue(
      [
        { id: 'd', start: 4, length: 3, source: 'deck', meaning: null },
        { id: 'm', start: 4, length: 8, source: 'manual', meaning: ' mặt trời mọc ', part_of_speech: 'n' },
        { id: 'x', start: 10, length: 50, source: 'manual', meaning: 'too long' },
        { id: 'k', start: 0, length: 3, source: 'deck', card_id: 'c1' },
        'broken',
      ],
      13,
    )
    expect(terms).toEqual([
      { id: 'k', start: 0, length: 3, source: 'deck', meaning: null, transcription: null, partOfSpeech: null, lemma: null },
      { id: 'm', start: 4, length: 8, source: 'manual', meaning: 'mặt trời mọc', transcription: null, partOfSpeech: 'n', lemma: null },
    ])
    expect(termsFromValue(null, 5)).toEqual([])
  })
})

describe('shiftTerms (STY-61)', () => {
  const before = 'The sun rose over the hill.'
  const terms = [term('the', 0, 3), term('sun', 4, 3), term('hill', 22, 4)]

  it('moves the terms after a change and keeps those before it', () => {
    expect(shiftTerms(before, 'The sun rose slowly over the hill.', terms).map((t) => [t.start, t.needsReview])).toEqual([
      [0, false],
      [4, false],
      [29, false],
    ])
  })

  it('flags a term the change touches and keeps it inside the text', () => {
    const shifted = shiftTerms(before, 'The moon rose over the hill.', terms)
    expect(shifted[1]).toMatchObject({ start: 4, length: 3, needsReview: true })
    expect(shifted[2]).toMatchObject({ start: 23, needsReview: false })
    expect(shiftTerms('abc', 'a', [term('c', 2, 1)])[0]).toMatchObject({ start: 0, length: 1, needsReview: true })
  })

  it('treats typing at either edge of a word as outside it, and drops every term when the text is emptied', () => {
    expect(shiftTerms('a sun', 'a suns', [term('sun', 2, 3)])[0]).toMatchObject({ start: 2, needsReview: false })
    expect(shiftTerms('a sun', 'a  sun', [term('sun', 2, 3)])[0]).toMatchObject({ start: 3, needsReview: false })
    expect(shiftTerms('a sun', '', [term('sun', 2, 3)])).toEqual([])
  })
})

describe('findOccurrences and overlapsAny', () => {
  it('finds each place of a word and tells overlapping ranges', () => {
    expect(findOccurrences('the cat and the hat', 'the')).toEqual([0, 12])
    expect(findOccurrences('aaa', 'aa')).toEqual([0])
    expect(findOccurrences('abc', '')).toEqual([])
    expect(overlapsAny({ start: 2, length: 2 }, [term('a', 3, 1)])).toBe(true)
    expect(overlapsAny({ start: 2, length: 2 }, [term('a', 3, 1)], 'a')).toBe(false)
    expect(overlapsAny({ start: 2, length: 2 }, [term('a', 4, 1)])).toBe(false)
  })
})

describe('sentenceAround', () => {
  it('returns the sentence that holds the word', () => {
    const text = 'It was cold. The sun rose over the hill! Birds sang'
    expect(sentenceAround(text, 17, 3)).toBe('The sun rose over the hill!')
    expect(sentenceAround(text, 41, 5)).toBe('Birds sang')
    expect(sentenceAround('해가 떴다. 새가 운다.', 7, 2)).toBe('새가 운다.')
  })
})
