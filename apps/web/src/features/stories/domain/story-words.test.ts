import { describe, expect, it } from 'vitest'

import { splitDuplicates, storyWordOf, storyWordsOf, type StoryTermText } from './story-words'

const text = '나는 학교에 갔다. 학교가 좋다!'
const term = (over: Partial<StoryTermText>): StoryTermText => ({ id: 't', text, start: 3, length: 2, meaning: 'trường', transcription: null, lemma: null, ...over })

describe('storyWordOf', () => {
  it('copies the word, its meaning and the sentence it is in', () => {
    expect(storyWordOf(term({ transcription: ' hak-gyo ' }))).toEqual({ key: '학교', front: '학교', meaning: 'trường', transcription: 'hak-gyo', sentence: '나는 학교에 갔다.' })
  })

  it('takes the dictionary form as the front when the editor gave one', () => {
    expect(storyWordOf(term({ start: 11, length: 2, lemma: '좋다', meaning: 'tốt' }))?.front).toBe('좋다')
  })

  it('leaves out a word without a meaning or outside the text', () => {
    expect(storyWordOf(term({ meaning: '  ' }))).toBeNull()
    expect(storyWordOf(term({ start: 30 }))).toBeNull()
  })
})

describe('storyWordsOf', () => {
  it('keeps each front once, where it was first read', () => {
    const words = storyWordsOf([term({ id: 'a' }), term({ id: 'b', start: 11, length: 2 }), term({ id: 'c', start: 11, length: 2, lemma: 'X', meaning: 'x' })])
    expect(words.map((word) => word.front)).toEqual(['학교', 'X'])
  })
})

describe('splitDuplicates', () => {
  it('reports the fronts the deck already has, ignoring case and spaces', () => {
    const words = storyWordsOf([term({ text: 'An Apple and a pear.', start: 3, length: 5, meaning: 'táo' }), term({ text: 'An Apple and a pear.', start: 15, length: 4, meaning: 'lê' })])
    expect(splitDuplicates(words, [' apple '])).toEqual({ fresh: [words[1]], duplicates: ['Apple'] })
  })
})
