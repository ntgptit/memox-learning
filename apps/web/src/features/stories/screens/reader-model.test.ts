import { describe, expect, it } from 'vitest'

import type { StoryBlock } from '../domain/story-blocks'

import { chapterTermsOf, commentableNumbers, readerTermOf, termKeysOf } from './reader-model'

const text = '지민은 할머니와 함께 기차를 탔습니다. 할머니는 창밖을 보며 오래된 이야기를 시작했습니다.'
const block: StoryBlock = {
  id: 'p2',
  kind: 'text',
  text,
  marks: [],
  terms: [{ id: 't1', start: text.indexOf('창밖'), length: 2, source: 'manual', meaning: 'ngoài cửa sổ', transcription: 'chang-bak', partOfSpeech: 'danh từ', lemma: null }],
}

describe('readerTermOf (SCR-C-STORY-TERM)', () => {
  it('gives the word, its reading, its meaning and the sentence it was read in (ST-C-STORY-TERM-OPEN)', () => {
    const term = readerTermOf(block, 't1')
    expect(term).toMatchObject({ word: '창밖', transcription: 'chang-bak', partOfSpeech: 'danh từ', meaning: 'ngoài cửa sổ', sentence: '할머니는 창밖을 보며 오래된 이야기를 시작했습니다.' })
    expect(term?.storyWord?.front).toBe('창밖')
  })

  it('keeps the sentence around the word as it is written in the text, for the look-up pane (29.7)', () => {
    expect(readerTermOf(block, 't1')).toMatchObject({ blockId: 'p2', written: '창밖', context: { before: '할머니는 ', after: '을 보며 오래된 이야기를 시작했습니다.' } })
  })

  it('shows the dictionary form when the editor gave one', () => {
    const withLemma: StoryBlock = { ...block, terms: [{ ...block.terms![0]!, lemma: '창밖(窓-)' }] }
    expect(readerTermOf(withLemma, 't1')?.word).toBe('창밖(窓-)')
  })

  it('has no word to add when the term has no meaning (ST12)', () => {
    const bare: StoryBlock = { ...block, terms: [{ ...block.terms![0]!, meaning: null }] }
    expect(readerTermOf(bare, 't1')?.storyWord).toBeNull()
  })

  it('finds nothing for an unknown term or a block without text', () => {
    expect(readerTermOf(block, 'nope')).toBeNull()
    expect(readerTermOf({ id: 'd', kind: 'divider' }, 't1')).toBeNull()
  })
})

describe('commentableNumbers', () => {
  it('numbers the paragraphs and quotes a reader can comment on, in reading order', () => {
    const blocks: StoryBlock[] = [
      { id: 'h', kind: 'heading', text: 'x', marks: [] },
      { id: 'a', kind: 'text', text: 'x', marks: [] },
      { id: 'd', kind: 'divider' },
      { id: 'q', kind: 'quote', text: 'x', marks: [] },
    ]
    expect([...commentableNumbers(blocks)]).toEqual([
      ['a', 1],
      ['q', 2],
    ])
  })
})

describe('chapterTermsOf (29.7, chapter words)', () => {
  it('lists each explained word of the chapter once, in reading order, with the paragraph it is first read in', () => {
    const first = '바다가 보였다. 창밖에 바다.'
    const blocks: StoryBlock[] = [
      { id: 'h', kind: 'heading', text: '바다', marks: [], terms: [{ ...block.terms![0]!, id: 'th', start: 0, length: 2, meaning: 'biển' }] },
      {
        id: 'a',
        kind: 'text',
        text: first,
        marks: [],
        terms: [
          { ...block.terms![0]!, id: 'ta2', start: first.indexOf('창밖'), length: 2 },
          { ...block.terms![0]!, id: 'ta1', start: 0, length: 2, meaning: 'biển' },
          { ...block.terms![0]!, id: 'ta3', start: first.lastIndexOf('바다'), length: 2, meaning: 'biển' },
        ],
      },
      { id: 'q', kind: 'quote', text: '구름', marks: [], terms: [{ ...block.terms![0]!, id: 'tq', start: 0, length: 2, meaning: null }] },
      { ...block, id: 'p2' },
    ]
    expect(chapterTermsOf(blocks, commentableNumbers(blocks)).map((item) => [item.term.id, item.term.word, item.number])).toEqual([
      ['ta1', '바다', 1],
      ['ta2', '창밖', 1],
    ])
  })
})

describe('termKeysOf (29.7, saved words)', () => {
  it('keys every explained term of the chapter by the word it saves, so each place the word is read shows it saved', () => {
    const blocks: StoryBlock[] = [
      { id: 'h', kind: 'heading', text: '창밖', marks: [], terms: [{ ...block.terms![0]!, id: 'th', start: 0, length: 2 }] },
      block,
      { id: 'q', kind: 'quote', text: '구름', marks: [], terms: [{ ...block.terms![0]!, id: 'tq', start: 0, length: 2, meaning: null }] },
      { id: 'd', kind: 'divider' },
    ]
    expect([...termKeysOf(blocks)]).toEqual([
      ['th', '창밖'],
      ['t1', '창밖'],
    ])
  })
})
