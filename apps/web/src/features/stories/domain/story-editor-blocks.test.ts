import { describe, expect, it } from 'vitest'

import type { DeckMatch, EditorTerm } from './story-glossary'
import { changeKind, type EditorBlock, kindChangeDrops, type TextEditorBlock, editorTermsOf, fromEditorBlocks, imageAssetIds, moveBlock, newBlock, toEditorBlocks, translationProgress, withDeckMatches, withMarkup } from './story-editor-blocks'

describe('editor blocks', () => {
  it('round-trips blocks through the editor form', () => {
    const blocks = [
      { id: 'a', kind: 'text' as const, text: 'Hi there', marks: [{ type: 'bold' as const, start: 0, length: 2 }] },
      { id: 'b', kind: 'image' as const, assetId: 'm1', caption: null },
      { id: 'c', kind: 'divider' as const },
    ]
    const editor = toEditorBlocks(blocks)
    expect(editor[0]).toEqual({ id: 'a', kind: 'text', markup: '**Hi** there', translations: {}, terms: [] })
    expect(fromEditorBlocks(editor, null)).toEqual(blocks)
  })

  it('leaves out an image block with no picture and trims captions', () => {
    expect(fromEditorBlocks([newBlock('image', 'x'), { id: 'y', kind: 'image', assetId: 'm', caption: '  cap ' }], null)).toEqual([{ id: 'y', kind: 'image', assetId: 'm', caption: 'cap' }])
  })

  it('keeps the markup between text kinds and empties other changes', () => {
    expect(changeKind({ id: 'a', kind: 'text', markup: 'x', translations: { 900: 'y' }, terms: [] }, 'quote')).toEqual({ id: 'a', kind: 'quote', markup: 'x', translations: { 900: 'y' }, terms: [] })
    expect(changeKind({ id: 'a', kind: 'text', markup: 'x', translations: {}, terms: [] }, 'divider')).toEqual({ id: 'a', kind: 'divider' })
    expect(changeKind({ id: 'a', kind: 'divider' }, 'heading')).toEqual({ id: 'a', kind: 'heading', markup: '', translations: {}, terms: [] })
  })

  it('says which kind changes drop what the block holds (SCR-A-STORY-CHAPTER-RETYPE-BLOCK)', () => {
    const term: EditorTerm = { id: 't', start: 0, length: 1, meanings: {}, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: false }
    const text = (change: Partial<TextEditorBlock> = {}): EditorBlock => ({ id: 'a', kind: 'text', markup: '', translations: {}, terms: [], ...change })
    expect(kindChangeDrops(text({ markup: 'Hi' }), 'quote')).toBe(false)
    expect(kindChangeDrops(text({ markup: 'Hi' }), 'text')).toBe(false)
    expect(kindChangeDrops(text({ markup: 'Hi' }), 'divider')).toBe(true)
    expect(kindChangeDrops(text({ markup: '**Hi**' }), 'image')).toBe(true)
    expect(kindChangeDrops(text({ translations: { 900: 'Chào' } }), 'divider')).toBe(true)
    expect(kindChangeDrops(text({ terms: [term] }), 'image')).toBe(true)
    expect(kindChangeDrops(text({ markup: '  ', translations: { 900: ' ' } }), 'divider')).toBe(false)
    expect(kindChangeDrops(text(), 'image')).toBe(false)
    expect(kindChangeDrops({ id: 'b', kind: 'image', assetId: 'm1', caption: '' }, 'text')).toBe(true)
    expect(kindChangeDrops({ id: 'b', kind: 'image', assetId: null, caption: 'Ga' }, 'divider')).toBe(true)
    expect(kindChangeDrops({ id: 'b', kind: 'image', assetId: null, caption: ' ' }, 'divider')).toBe(false)
    expect(kindChangeDrops({ id: 'b', kind: 'image', assetId: 'm1', caption: 'Ga' }, 'image')).toBe(false)
    expect(kindChangeDrops({ id: 'c', kind: 'divider' }, 'heading')).toBe(false)
  })

  it('previews one language: its trimmed translation and only the words with a meaning in it (STY-81)', () => {
    const term = (id: string, start: number, meanings: Record<string, string>): EditorTerm => ({ id, start, length: 2, meanings, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: false })
    const editor = toEditorBlocks([{ id: 'a', kind: 'text', text: 'Hi yo', marks: [] }], { a: [term('hi', 0, { 900: 'chào', 901: 'hello' }), term('yo', 3, { 900: 'ê' })] }, { a: { 900: 'Chào ê', 901: '  Hello yo ' } })
    expect(editor[0]).toMatchObject({ translations: { 900: 'Chào ê', 901: '  Hello yo ' } })
    const [preview] = fromEditorBlocks(editor, 901)
    expect(preview).toMatchObject({ translation: 'Hello yo', terms: [{ id: 'hi', meaning: 'hello' }] })
    expect(preview?.kind === 'text' && preview.terms).toHaveLength(1)
    expect(fromEditorBlocks([{ id: 'b', kind: 'quote', markup: 'Yo', translations: { 901: '  ' }, terms: [] }], 901)).toEqual([{ id: 'b', kind: 'quote', text: 'Yo', marks: [] }])
  })

  it('counts translated text blocks of one language out of all text blocks, images and dividers aside', () => {
    const blocks: EditorBlock[] = [
      { id: 'a', kind: 'text', markup: 'x', translations: { 900: 'y', 901: 'z' }, terms: [] },
      { id: 'b', kind: 'heading', markup: 'x', translations: { 900: ' ', 901: 'w' }, terms: [] },
      { id: 'c', kind: 'divider' },
      newBlock('image', 'd'),
    ]
    expect(translationProgress(blocks, 900)).toEqual({ translated: 1, total: 2 })
    expect(translationProgress(blocks, 901)).toEqual({ translated: 2, total: 2 })
  })

  it('moves marked words with the text, flags those an edit touched and previews only reviewed ones (STY-61)', () => {
    const term = (id: string, start: number, length: number, needsReview = false): EditorTerm => ({
      id, start, length, meanings: { 900: ' m ' }, transcription: '', partOfSpeechId: null, lemma: '', note: 'n', needsReview,
    })
    const [block] = toEditorBlocks([{ id: 'a', kind: 'text', text: 'The sun rose', marks: [] }], { a: [term('sun', 4, 3), term('rose', 8, 4)] })
    if (block === undefined || block.kind !== 'text') throw new Error('expected a text block')
    const edited = withMarkup(block, '**The** bright sun rose')
    expect(edited.terms.map((t) => [t.start, t.needsReview])).toEqual([[11, false], [15, false]])
    const touched = withMarkup(edited, '**The** bright moon rose')
    expect(touched.terms[0]).toMatchObject({ needsReview: true })
    expect(fromEditorBlocks([touched], 900)[0]).toMatchObject({ terms: [{ id: 'rose', start: 16, meaning: 'm', transcription: null }] })
    expect(editorTermsOf([touched, newBlock('divider', 'd'), newBlock('text', 'e')])).toEqual({ a: touched.terms })
  })

  it('moves a block within the list only', () => {
    expect(moveBlock(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(moveBlock(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'b', 'c'])
  })

  it('lists each image once', () => {
    expect(imageAssetIds([{ id: 'a', kind: 'image', assetId: 'm', caption: '' }, { id: 'b', kind: 'image', assetId: 'm', caption: '' }, newBlock('image', 'c')])).toEqual(['m'])
  })

  it('previews the deck matches learners would see: not turned off, not under a manual word (STY-56, STY-57)', () => {
    const manual: EditorTerm = { id: 'm', start: 0, length: 3, meanings: { 900: 'mèo' }, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: false }
    const preview = fromEditorBlocks([{ id: 'a', kind: 'text', markup: 'cat and dog and fox', translations: {}, terms: [manual] }, newBlock('divider', 'd')], 900)
    const match = (id: string, start: number, isDisabled = false, meanings: Record<string, string> = { 900: id }): DeckMatch => ({ id, start, length: 3, meanings, transcription: null, isDisabled })
    const result = withDeckMatches(preview, (blockId) => (blockId === 'a' ? [match('dog', 8), match('cat', 0), match('fox', 16, true), match('and', 4, false, { 901: 'và' })] : []), 900)
    expect(result[0]?.kind === 'text' && result[0].terms?.map((term) => `${term.id}:${term.source}:${term.meaning}`)).toEqual(['m:manual:mèo', 'dog:deck:dog'])
    expect(result[1]).toEqual({ id: 'd', kind: 'divider' })
  })
})
