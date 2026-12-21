import { describe, expect, it } from 'vitest'

import type { StoryBlock } from './story-blocks'
import { allowedStatuses, blockProblems, blocksToPayload, hasUnpublishedChapters, languageProblems, unpublishedChapterCount } from './story-editing'
import type { EditorBlock } from './story-editor-blocks'
import type { EditorTerm } from './story-glossary'

const text = (id: string, value: string, marks: { type: 'bold' | 'italic'; start: number; length: number }[] = []): StoryBlock => ({ id, kind: 'text', text: value, marks })

describe('blockProblems', () => {
  it('finds empty text, long text, marks outside the text and repeated ids', () => {
    const blocks: StoryBlock[] = [text('a', '  '), text('b', 'abc', [{ type: 'bold', start: 2, length: 5 }]), text('a', 'x'.repeat(11))]
    expect(blockProblems(blocks, { maxParagraphChars: 10, maxImages: 1, maxTranslationLanguages: 3 })).toEqual([
      { code: 'empty_text', blockId: 'a' },
      { code: 'mark_outside_text', blockId: 'b' },
      { code: 'duplicate_id', blockId: 'a' },
      { code: 'text_too_long', blockId: 'a', max: 10 },
    ])
  })

  it('counts images and checks captions', () => {
    const image = (id: string, caption: string | null): StoryBlock => ({ id, kind: 'image', assetId: 'm', caption })
    expect(blockProblems([image('i1', 'x'.repeat(301)), image('i2', null)], { maxParagraphChars: 10, maxImages: 1, maxTranslationLanguages: 3 })).toEqual([
      { code: 'too_many_images', max: 1 },
      { code: 'caption_too_long', blockId: 'i1', max: 300 },
    ])
    expect(blockProblems([text('a', 'fine'), { id: 'd', kind: 'divider' }])).toEqual([])
  })

  it('takes a chapter of any number of blocks (STY-06)', () => {
    expect(blockProblems(Array.from({ length: 3000 }, (_, index) => text(`b${index}`, 'Line')))).toEqual([])
  })
})

const limits = { maxParagraphChars: 10, maxImages: 1, maxTranslationLanguages: 3 }
const term = (id: string, meanings: Record<string, string>): EditorTerm => ({ id, start: 0, length: 2, meanings, transcription: ' ', partOfSpeechId: null, lemma: 'hi', note: '', needsReview: true })

describe('languageProblems', () => {
  it('says which language a too long translation is in, even one not chosen (STY-81)', () => {
    const blocks: EditorBlock[] = [{ id: 't', kind: 'text', markup: 'ok', translations: { 900: 'short', 901: 'x'.repeat(11) }, terms: [] }]
    expect(languageProblems(blocks, limits)).toEqual([{ code: 'translation_too_long', blockId: 't', languageId: 901, max: 10 }])
  })

  it('says a marked word left with no meaning, e.g. after its language was removed (Review Focus 4)', () => {
    const blocks: EditorBlock[] = [{ id: 't', kind: 'text', markup: 'Hi', translations: {}, terms: [term('w', {}), term('v', { 900: '  ' }), term('ok', { 900: 'chào' })] }]
    expect(languageProblems(blocks, limits)).toEqual([
      { code: 'term_without_meaning', blockId: 't', termId: 'w' },
      { code: 'term_without_meaning', blockId: 't', termId: 'v' },
    ])
  })
})

describe('blocksToPayload', () => {
  it('writes the shape the save routine takes: trimmed translations and meanings, blank ones left out', () => {
    const blocks: EditorBlock[] = [
      { id: 'a', kind: 'text', markup: '**Hi**', translations: { 900: ' Chào ', 901: '  ' }, terms: [term('t', { 900: ' chào ', 901: '' })] },
      { id: 'i', kind: 'image', assetId: 'm', caption: ' ' },
      { id: 'x', kind: 'image', assetId: null, caption: '' },
      { id: 'd', kind: 'divider' },
    ]
    expect(blocksToPayload(blocks)).toEqual([
      {
        id: 'a', kind: 'text', text: 'Hi', marks: [{ type: 'bold', start: 0, length: 2 }], translations: { 900: 'Chào' },
        terms: [{ id: 't', start: 0, length: 2, meanings: { 900: 'chào' }, transcription: null, part_of_speech_id: null, lemma: 'hi', note: null, needs_review: true }],
      },
      { id: 'i', kind: 'image', asset_id: 'm', caption: null },
      { id: 'd', kind: 'divider' },
    ])
  })
})

describe('publishing', () => {
  it('counts the chapters not yet published, over one story or many', () => {
    expect(hasUnpublishedChapters({ chapterCount: 4, publishedChapterCount: 1 })).toBe(true)
    expect(hasUnpublishedChapters({ chapterCount: 4, publishedChapterCount: 4 })).toBe(false)
    expect(hasUnpublishedChapters({ chapterCount: 0, publishedChapterCount: 0 })).toBe(false)
    expect(unpublishedChapterCount([{ chapterCount: 4, publishedChapterCount: 1 }, { chapterCount: 2, publishedChapterCount: 2 }, { chapterCount: 40, publishedChapterCount: 0 }])).toBe(43)
  })

  it('never offers draft once learners saw it', () => {
    expect(allowedStatuses('draft', false)).toEqual(['published', 'hidden'])
    expect(allowedStatuses('hidden', true)).toEqual(['published'])
    expect(allowedStatuses('published', true)).toEqual(['hidden'])
  })
})
