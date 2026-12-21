import { describe, expect, it } from 'vitest'

import { applyChapterText, chapterToText } from './chapter-text'
import type { EditorBlock, TextEditorBlock } from './story-editor-blocks'
import type { EditorTerm } from './story-glossary'

const LABEL = 'ảnh'

function text(id: string, markup: string, change: Partial<TextEditorBlock> = {}): EditorBlock {
  return { id, kind: 'text', markup, translations: {}, terms: [], ...change }
}

function term(id: string, start: number, length: number): EditorTerm {
  return { id, start, length, meanings: { 900: 'nghĩa' }, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: false }
}

function ids() {
  let next = 0
  return () => {
    next += 1
    return `new-${next}`
  }
}

function apply(previous: readonly EditorBlock[], source: string) {
  const { images } = chapterToText(previous, LABEL)
  return applyChapterText(previous, source, images, ids())
}

function applied(previous: readonly EditorBlock[], source: string) {
  const result = apply(previous, source)
  if (!result.ok) throw new Error(JSON.stringify(result.errors))
  return result
}

describe('chapterToText', () => {
  it('writes every kind of block with a blank line between blocks', () => {
    const blocks: EditorBlock[] = [
      { id: 'h', kind: 'heading', markup: 'Chương một', translations: {}, terms: [] },
      text('a', 'Ngày **xưa** có\nmột cô bé.'),
      { id: 'q', kind: 'quote', markup: '*Đừng đi*', translations: {}, terms: [] },
      { id: 'd', kind: 'divider' },
      { id: 'i', kind: 'image', assetId: 'm1', caption: 'Cô bé' },
    ]
    const result = chapterToText(blocks, LABEL)
    expect(result.text).toBe('# Chương một\n\nNgày **xưa** có\nmột cô bé.\n\n> *Đừng đi*\n\n---\n\n[[ảnh 1]]')
    expect(result.images).toEqual({ 1: blocks[4] })
  })

  it('escapes a paragraph that would read as another kind', () => {
    const blocks = [text('a', '# không phải tiêu đề'), text('b', '> không phải trích dẫn'), text('c', '---'), text('d', '\\*sao'), text('e', '[[ảnh 1]]')]
    expect(chapterToText(blocks, LABEL).text).toBe('\\# không phải tiêu đề\n\n\\> không phải trích dẫn\n\n\\---\n\n\\\\*sao\n\n\\[[ảnh 1]]')
  })

  it('writes nothing for an empty chapter', () => {
    expect(chapterToText([], LABEL)).toEqual({ text: '', images: {} })
  })
})

describe('applyChapterText', () => {
  it('splits a pasted chapter into blocks of the right kinds (AC-ST12)', () => {
    const paragraphs = Array.from({ length: 20 }, (_, index) => `Đoạn ${index + 1}.`)
    const source = ['# Mở đầu', '> Một câu nói', '---', ...paragraphs].join('\n\n')
    const result = applied([], source)
    expect(result.blocks.map((block) => block.kind)).toEqual(['heading', 'quote', 'divider', ...paragraphs.map(() => 'text')])
    expect(result.blocks[0]).toEqual({ id: 'new-1', kind: 'heading', markup: 'Mở đầu', translations: {}, terms: [] })
    expect(result.blocks[3]).toEqual({ id: 'new-4', kind: 'text', markup: 'Đoạn 1.', translations: {}, terms: [] })
    expect(result.summary).toEqual({ kept: 0, edited: 0, added: 23, removed: 0 })
    expect(result.dropsData).toBe(false)
    expect(result.changed).toBe(true)
  })

  it('treats several blank lines, blank lines holding spaces and a trailing newline as one break', () => {
    const result = applied([], '\n\nMột\n \n\n\t\nHai\n')
    expect(result.blocks.map((block) => (block.kind === 'text' ? block.markup : block.kind))).toEqual(['Một', 'Hai'])
  })

  it('keeps every block unchanged on a round trip (AC-ST13)', () => {
    const previous: EditorBlock[] = [
      { id: 'h', kind: 'heading', markup: 'Tiêu đề', translations: { 900: 'Title' }, terms: [] },
      text('a', 'Có **một** con\nmèo.', { translations: { 900: 'A cat.' }, terms: [term('t1', 3, 3)] }),
      text('b', '# giả tiêu đề'),
      text('c', '\\*sao'),
      { id: 'q', kind: 'quote', markup: 'Nói', translations: {}, terms: [] },
      { id: 'd', kind: 'divider' },
      { id: 'i', kind: 'image', assetId: 'm1', caption: 'Mèo' },
      text('e', 'Cuối.'),
    ]
    const source = chapterToText(previous, LABEL).text
    const result = applied(previous, source)
    expect(result.blocks).toEqual(previous)
    result.blocks.forEach((block, index) => expect(block).toBe(previous[index]))
    expect(result.summary).toEqual({ kept: 8, edited: 0, added: 0, removed: 0 })
    expect(result.changed).toBe(false)
  })

  it('keeps the id, translation and shifted words of an edited paragraph and gives an inserted one a new id (AC-ST14)', () => {
    const previous = [text('p1', 'Một.'), text('p2', 'Hai.'), text('p3', 'Ba.'), text('p4', 'Bốn.'), text('p5', 'Con mèo ngủ trên ghế.', { translations: { 900: 'The cat sleeps.' }, terms: [term('far', 15, 6), term('near', 4, 3)] })]
    const result = applied(previous, 'Một.\n\nHai.\n\nMới chèn.\n\nBa.\n\nBốn.\n\nCon chó ngủ trên ghế.')
    const edited = result.blocks[5] as TextEditorBlock
    expect(result.blocks.map((block) => block.id)).toEqual(['p1', 'p2', 'new-1', 'p3', 'p4', 'p5'])
    expect(edited.markup).toBe('Con chó ngủ trên ghế.')
    expect(edited.translations).toEqual({ 900: 'The cat sleeps.' })
    expect(edited.terms.find((item) => item.id === 'far')).toMatchObject({ start: 15, length: 6, needsReview: false })
    expect(edited.terms.find((item) => item.id === 'near')).toMatchObject({ needsReview: true })
    expect(result.summary).toEqual({ kept: 4, edited: 1, added: 1, removed: 0 })
    expect(result.dropsData).toBe(false)
  })

  it('keeps the id and data of paragraphs that only moved', () => {
    const previous = [text('a', 'A.', { translations: { 900: 'a' } }), text('b', 'B.', { translations: { 900: 'b' } }), text('c', 'C.')]
    const result = applied(previous, 'C.\n\nA.\n\nB.')
    expect(result.blocks).toEqual([previous[2], previous[0], previous[1]])
    expect(result.summary).toEqual({ kept: 3, edited: 0, added: 0, removed: 0 })
    expect(result.changed).toBe(true)
  })

  it('matches two paragraphs with the same text in order', () => {
    const previous = [text('a', 'Lặp.'), text('b', 'Giữa.'), text('c', 'Lặp.')]
    expect(applied(previous, 'Lặp.\n\nGiữa.\n\nLặp.').blocks.map((block) => block.id)).toEqual(['a', 'b', 'c'])
    expect(applied(previous, 'Giữa.\n\nLặp.').blocks.map((block) => block.id)).toEqual(['b', 'c'])
  })

  it('keeps the data of a paragraph whose kind changed between text kinds', () => {
    const previous = [text('a', 'Tiêu đề', { translations: { 900: 'Title' } })]
    const result = applied(previous, '# Tiêu đề')
    expect(result.blocks).toEqual([{ id: 'a', kind: 'heading', markup: 'Tiêu đề', translations: { 900: 'Title' }, terms: [] }])
    expect(result.summary).toEqual({ kept: 0, edited: 1, added: 0, removed: 0 })
  })

  it('drops a removed paragraph and says it held data only when it did (AC-ST15)', () => {
    const previous = [text('a', 'A.'), text('b', 'B.', { translations: { 900: 'b' } }), text('c', 'C.')]
    const dropped = applied(previous, 'A.\n\nC.')
    expect(dropped.blocks.map((block) => block.id)).toEqual(['a', 'c'])
    expect(dropped.summary).toEqual({ kept: 2, edited: 0, added: 0, removed: 1 })
    expect(dropped.dropsData).toBe(true)
    expect(applied([text('a', 'A.'), text('b', 'B.')], 'A.').dropsData).toBe(false)
    expect(applied([text('a', 'A.'), text('b', 'B.', { translations: { 900: '  ' } })], 'A.').dropsData).toBe(false)
    expect(applied([text('a', 'A.'), text('b', 'B.', { terms: [term('t', 0, 1)] })], 'A.').dropsData).toBe(true)
  })

  it('moves an image by its line and drops it when the line is gone', () => {
    const image: EditorBlock = { id: 'i', kind: 'image', assetId: 'm1', caption: '' }
    const previous = [text('a', 'A.'), image, text('b', 'B.')]
    const moved = applied(previous, '[[ảnh 1]]\n\nA.\n\nB.')
    expect(moved.blocks).toEqual([image, previous[0], previous[2]])
    const removed = applied(previous, 'A.\n\nB.')
    expect(removed.blocks.map((block) => block.id)).toEqual(['a', 'b'])
    expect(removed.dropsData).toBe(true)
    expect(applied([{ id: 'e', kind: 'image', assetId: null, caption: '' }], '').dropsData).toBe(false)
  })

  it('reads an image line whatever word comes before the number', () => {
    const image: EditorBlock = { id: 'i', kind: 'image', assetId: 'm1', caption: '' }
    expect(applied([image], '[[image 1]]').blocks).toEqual([image])
    expect(applied([image], '[[ 1 ]]').blocks).toEqual([image])
  })

  it('reports an unknown or repeated image line by line', () => {
    const image: EditorBlock = { id: 'i', kind: 'image', assetId: 'm1', caption: '' }
    expect(apply([image], 'A.\n\n[[ảnh 2]]')).toEqual({ ok: false, errors: [{ code: 'image_unknown', line: 3 }] })
    expect(apply([image], '[[ảnh 1]]\n\nB\nC\n\n[[ảnh 1]]')).toEqual({ ok: false, errors: [{ code: 'image_repeated', line: 6 }] })
  })

  it('reports an empty heading or quote', () => {
    expect(apply([], 'A.\n\n#\n\n> ')).toEqual({ ok: false, errors: [{ code: 'empty_text', line: 3 }, { code: 'empty_text', line: 5 }] })
  })

  it('reports a paragraph over the length limit', () => {
    const limits = { maxParagraphChars: 5, maxImages: 30, maxTranslationLanguages: 3 }
    expect(applyChapterText([], 'Ngắn\n\n**Dài quá**', {}, ids(), limits)).toEqual({ ok: false, errors: [{ code: 'text_too_long', line: 3, max: 5 }] })
  })

  it('reports too many images', () => {
    const limits = { maxParagraphChars: 5000, maxImages: 1, maxTranslationLanguages: 3 }
    const images = { 1: { id: 'i', kind: 'image' as const, assetId: 'm1', caption: '' }, 2: { id: 'j', kind: 'image' as const, assetId: 'm2', caption: '' } }
    const result = applyChapterText([], '[[ảnh 1]]\n\n[[ảnh 2]]\n\nC.', images, ids(), limits)
    expect(result).toEqual({ ok: false, errors: [{ code: 'too_many_images', line: null, max: 1 }] })
  })

  it('takes a chapter of any number of paragraphs (STY-06)', () => {
    const text = Array.from({ length: 3000 }, (_, index) => `Đoạn ${index + 1}.`).join('\n\n')
    const result = applied([], text)
    expect(result.blocks).toHaveLength(3000)
    expect(result.summary).toEqual({ kept: 0, edited: 0, added: 3000, removed: 0 })
  })

  it('turns empty text into an empty chapter', () => {
    const result = applied([text('a', 'A.')], '  \n\n ')
    expect(result.blocks).toEqual([])
    expect(result.summary).toEqual({ kept: 0, edited: 0, added: 0, removed: 1 })
  })
})
