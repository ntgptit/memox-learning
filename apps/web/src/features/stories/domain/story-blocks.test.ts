import { describe, expect, it } from 'vitest'

import { blockFromRow, blocksFromRows, countWords, gluedChunks, hasTranslations, segmentText, type Mark, type ParagraphRow } from './story-blocks'

function row(partial: Partial<ParagraphRow>): ParagraphRow {
  return { id: 'p1', chapter_id: 'c1', position: 1, kind: 'text', body: null, asset_id: null, caption: null, ...partial }
}

describe('blockFromRow', () => {
  it('reads a text block from JSON text (local) and from an object (RPC)', () => {
    expect(blockFromRow(row({ body: '{"text":"Hi there","marks":[{"type":"bold","start":0,"length":2}]}' }))).toEqual({
      id: 'p1',
      kind: 'text',
      text: 'Hi there',
      marks: [{ type: 'bold', start: 0, length: 2 }],
    })
    expect(blockFromRow(row({ kind: 'quote', body: { text: 'Q' } }))).toEqual({ id: 'p1', kind: 'quote', text: 'Q', marks: [] })
  })

  it('drops marks that do not fit the text and rows it cannot draw', () => {
    const block = blockFromRow(row({ body: '{"text":"abc","marks":[{"type":"bold","start":2,"length":5},{"type":"underline","start":0,"length":1}]}' }))
    expect(block).toMatchObject({ marks: [] })
    expect(blockFromRow(row({ body: '{broken' }))).toBeNull()
    expect(blockFromRow(row({ kind: 'poem', body: '{"text":"x"}' }))).toBeNull()
    expect(blockFromRow(row({ kind: 'image', asset_id: null }))).toBeNull()
  })

  it('keeps a text block\'s translation and ignores an empty one (STY-51)', () => {
    expect(blockFromRow(row({ body: '{"text":"Hi"}', translation: ' Chào ' }))).toEqual({ id: 'p1', kind: 'text', text: 'Hi', marks: [], translation: 'Chào' })
    expect(blockFromRow(row({ body: '{"text":"Hi"}', translation: '' }))).toEqual({ id: 'p1', kind: 'text', text: 'Hi', marks: [] })
    expect(hasTranslations([{ id: 'a', kind: 'divider' }, { id: 'b', kind: 'text', text: 'x', marks: [] }])).toBe(false)
    expect(hasTranslations([{ id: 'b', kind: 'text', text: 'x', marks: [], translation: 'y' }])).toBe(true)
  })

  it('reads the marked words of a text block and leaves the key out when there are none (STY-65)', () => {
    const block = blockFromRow(row({ body: '{"text":"The sun"}', terms: [{ id: 't1', start: 4, length: 3, source: 'manual', meaning: 'mặt trời' }] }))
    expect(block).toMatchObject({ terms: [{ id: 't1', start: 4, length: 3, meaning: 'mặt trời' }] })
    expect(blockFromRow(row({ body: '{"text":"The sun"}', terms: [] }))).not.toHaveProperty('terms')
  })

  it('reads image and divider blocks', () => {
    expect(blockFromRow(row({ kind: 'image', asset_id: 'a1', caption: 'Hill' }))).toEqual({ id: 'p1', kind: 'image', assetId: 'a1', caption: 'Hill' })
    expect(blockFromRow(row({ kind: 'divider' }))).toEqual({ id: 'p1', kind: 'divider' })
  })
})

describe('blocksFromRows', () => {
  it('orders by position and leaves out rows it cannot draw', () => {
    const blocks = blocksFromRows([row({ id: 'b', position: 2, kind: 'divider' }), row({ id: 'x', position: 3, kind: 'poem' }), row({ id: 'a', position: 1, kind: 'divider' })])
    expect(blocks.map((block) => block.id)).toEqual(['a', 'b'])
  })
})

describe('segmentText', () => {
  it('splits at mark boundaries and combines overlapping marks', () => {
    expect(
      segmentText('The sun rose', [
        { type: 'bold', start: 0, length: 7 },
        { type: 'italic', start: 4, length: 8 },
      ]),
    ).toEqual([
      { text: 'The ', bold: true, italic: false, termId: null },
      { text: 'sun', bold: true, italic: true, termId: null },
      { text: ' rose', bold: false, italic: true, termId: null },
    ])
  })

  it('cuts at marked words and names the word of each run', () => {
    expect(segmentText('The sun rose', [{ type: 'bold', start: 0, length: 5 }], [{ id: 't1', start: 4, length: 3 }]).map((seg) => [seg.text, seg.bold, seg.termId])).toEqual([
      ['The ', true, null],
      ['s', true, 't1'],
      ['un', false, 't1'],
      [' rose', false, null],
    ])
  })

  it('returns the whole text as one plain run without marks', () => {
    expect(segmentText('Plain', [])).toEqual([{ text: 'Plain', bold: false, italic: false, termId: null }])
  })
})

describe('gluedChunks', () => {
  const chunksOf = (text: string, terms: { id: string; start: number; length: number }[], marks: Mark[] = []) =>
    gluedChunks(segmentText(text, marks, terms)).map((chunk) => [chunk.glued, chunk.segments.map((segment) => segment.text).join('')])

  it('keeps a Korean particle on the line of its marked word, so the edge of the word is never a line break', () => {
    const text = '그녀의 목소리로 말했다'
    expect(chunksOf(text, [{ id: 't1', start: text.indexOf('목소리'), length: 3 }])).toEqual([
      [false, '그녀의 '],
      [true, '목소리로'],
      [false, ' 말했다'],
    ])
  })

  it('keeps the full particle and punctuation up to the next space', () => {
    const text = '“목소리”가 들렸다'
    expect(chunksOf(text, [{ id: 't1', start: 1, length: 3 }])).toEqual([
      [true, '“목소리”가'],
      [false, ' 들렸다'],
    ])
    expect(chunksOf('목소리로는 컸다', [{ id: 't1', start: 0, length: 3 }])).toEqual([
      [true, '목소리로는'],
      [false, ' 컸다'],
    ])
  })

  it('keeps marked words that touch, or share one letter between them, in one piece', () => {
    expect(chunksOf('눈사람이 웃었다', [{ id: 't1', start: 0, length: 1 }, { id: 't2', start: 1, length: 2 }])).toEqual([
      [true, '눈사람이'],
      [false, ' 웃었다'],
    ])
    expect(chunksOf('눈과사람', [{ id: 't1', start: 0, length: 1 }, { id: 't2', start: 2, length: 2 }])).toEqual([[true, '눈과사람']])
  })

  it('glues nothing across a space and keeps every letter and mark of the text', () => {
    const chunks = gluedChunks(segmentText('The sun rose', [{ type: 'bold', start: 0, length: 5 }], [{ id: 't1', start: 4, length: 3 }]))
    expect(chunks.map((chunk) => [chunk.glued, chunk.segments.map((segment) => [segment.text, segment.bold, segment.termId])])).toEqual([
      [false, [['The ', true, null]]],
      [true, [['s', true, 't1'], ['un', false, 't1']]],
      [false, [[' rose', false, null]]],
    ])
    expect(chunksOf('Plain', [])).toEqual([[false, 'Plain']])
  })

  it('stops at CJK punctuation and caps head and tail so spaceless Japanese or Chinese sentences never become one wide nowrap chunk', () => {
    const jp = '今日は天気がいいので、公園を散歩して帰りに本屋に寄りました。'
    expect(chunksOf(jp, [{ id: 't1', start: jp.indexOf('公園'), length: 2 }])).toEqual([
      [false, '今日は天気がいいので、'],
      [true, '公園を散歩し'],
      [false, 'て帰りに本屋に寄りました。'],
    ])
    const zh = '今天天气非常好我打算去图书馆借几本有趣的中文小说回家看'
    expect(chunksOf(zh, [{ id: 't1', start: zh.indexOf('图书馆'), length: 3 }])).toEqual([
      [false, '今天天气非常好我打'],
      [true, '算去图书馆借几本有'],
      [false, '趣的中文小说回家看'],
    ])
    const jpEnd = '公園。次の文'
    expect(chunksOf(jpEnd, [{ id: 't1', start: 0, length: 2 }])).toEqual([
      [true, '公園'],
      [false, '。次の文'],
    ])
  })

  it('never cuts a letter made of several code points', () => {
    expect(chunksOf('a cat🐈‍⬛ ran', [{ id: 't1', start: 2, length: 3 }])).toEqual([
      [false, 'a '],
      [true, 'cat🐈‍⬛'],
      [false, ' ran'],
    ])
    expect(chunksOf('café noir', [{ id: 't1', start: 0, length: 3 }])).toEqual([
      [true, 'café'],
      [false, ' noir'],
    ])
  })
})

describe('countWords', () => {
  it('counts runs of non-space like the server', () => {
    expect(countWords('  The sun   rose. ')).toBe(3)
    expect(countWords('   ')).toBe(0)
  })
})
