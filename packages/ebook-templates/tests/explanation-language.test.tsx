import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { localizeExplanation } from '../src/core/explanation/localize-explanation.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  ebookChapterDocumentSchema,
  extractExplainableKeys,
  extractPrintedTexts,
  extractTranslationKeys,
  mapPrintedTexts,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { EVERY_KIND_DOCUMENT } from './support/every-block-kind.ts'
import { makeExplanationHost } from './support/explanation-host.tsx'

afterEach(cleanup)

const TITLE = 'block:h1'
const NOTE = 'note:n1'
const EMPTY_NOTE = 'note:n2'
const HEAD = 'cell:t1:h1'
const CELL = 'cell:t1:c1'
const PROMPT = 'prompt:ex1'

const blocks: EbookBlock[] = [
  { blockId: 'h1', kind: 'section-heading', payload: { title: 'Tenses', level: 2 } },
  { blockId: 'k1', kind: 'section-heading', payload: { title: '시제', level: 3 } },
  { blockId: 'n1', kind: 'page-note', payload: { tone: 'info', body: 'Use **-았/었-** for the past.' } },
  { blockId: 'n2', kind: 'page-note', payload: { tone: 'info' } },
  {
    blockId: 't1',
    kind: 'cue-table',
    payload: {
      headers: ['Meaning', '한국어'],
      headerCells: [{ cellId: 'h1', text: '' }, { text: '한국어' }],
      rows: [{ lineId: 'r1', cells: [{ cellId: 'c1', text: '' }, { cellId: 'c2', text: '갔어요' }] }],
    },
  },
  {
    blockId: 'ex1',
    kind: 'exercise-choice',
    exerciseVersion: 1,
    payload: {
      prompt: 'Choose the correct answer.',
      items: [
        {
          itemId: 'q1',
          prompt: '어제 학교에 ____.',
          options: [
            { optionId: 'o1', label: '갔어요' },
            { optionId: 'o2', label: '가요' },
          ],
          correctOptionIds: ['o1'],
        },
      ],
    },
  },
]

function documentWith(explanation?: { language: string; keys: string[] }): EbookChapterDocument {
  return ebookChapterDocumentSchema.parse({
    schemaVersion: 1,
    templateKey: 'korean-grammar-in-use/beginner',
    ...(explanation === undefined ? {} : { explanation }),
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '10', pageKind: 'practice', blocks }],
  })
}

const KEYS = [TITLE, NOTE, EMPTY_NOTE, HEAD, CELL, PROMPT]
const explained = () => documentWith({ language: 'en', keys: KEYS })

const en = {
  [TITLE]: 'Tenses',
  [EMPTY_NOTE]: 'Printed only as a layer.',
  [HEAD]: 'Meaning',
  [CELL]: 'went',
  'cell:t1:c2': 'went (polite)',
  'block:k1': 'Tense',
}
const vi_ = {
  [TITLE]: 'Thì',
  [NOTE]: 'Dùng **-았/었-** cho quá khứ.',
  [EMPTY_NOTE]: 'Chỉ có ở lớp dịch.',
  [HEAD]: 'Nghĩa',
  [CELL]: 'đã đi',
  [PROMPT]: 'Chọn đáp án đúng.',
  'cell:t1:c2': 'đã đi (lịch sự)',
  'block:k1': 'Thì',
}
const layers = { en, vi: vi_ }

describe('explanation field', () => {
  const issuesOf = (explanation: unknown) => {
    const result = ebookChapterDocumentSchema.safeParse({ ...documentWith(), explanation })
    return result.success ? [] : result.error.issues.map((issue) => issue.message)
  }

  it('keeps a document without it valid and unchanged', () => {
    expect('explanation' in documentWith()).toBe(false)
  })

  it('accepts keys of printed texts', () => {
    expect(issuesOf({ language: 'en', keys: KEYS })).toEqual([])
  })

  it('rejects a key the chapter does not have, a repeated key and a text the reader has to translate', () => {
    expect(issuesOf({ language: 'en', keys: ['note:nowhere'] })).toEqual([expect.stringContaining('note:nowhere')])
    expect(issuesOf({ language: 'en', keys: [NOTE, NOTE] })).toEqual([expect.stringContaining('Duplicate')])
    expect(issuesOf({ language: 'en', keys: ['translationSource:ex1:q1'] })).toHaveLength(1)
  })

  it('rejects an empty list and an unknown shape', () => {
    expect(issuesOf({ language: 'en', keys: [] })).not.toEqual([])
    expect(issuesOf({ language: '', keys: [NOTE] })).not.toEqual([])
    expect(issuesOf({ language: 'en', keys: [NOTE], extra: 1 })).not.toEqual([])
  })
})

describe('link between printed texts and translation keys', () => {
  /** Keys that no single printed text stands behind. `block:` is listed for the kinds that have no title of their own. */
  const WITHOUT_ONE_TEXT = [
    ...['eb', 'ct', 'hs', 'il', 'ig', 'ld', 'xf', 'xc', 'xm', 'xo', 'xw', 'xt', 'xs', 'sd', 'cu'].map((id) => `block:${id}`),
    ...['vg', 'vs', 'gb'].map((id) => `vocab:${id}-v`),
    ...['rowGroup:ct:row', 'rowGroup:xt:row', 'line:ct-r2', 'custom:cu:turns', 'translationSource:xw:xw-2'],
    ...['xf:xf-a', 'xf:xf-b'].map((id) => `groupAlt:${id}`),
    ...['xf-a1', 'xf-b1', 'xf-a-bl', 'xf-b-bl', 'xc-a1', 'xc-b1', 'xm-1', 'xm-2', 'xo-1', 'xw-1', 'xw-2', 'xt-1', 'xs-1', 'xs-2'].map((id) => `item:${id}`),
  ]

  it('covers a valid chapter with every kind of block', () => {
    expect(ebookChapterDocumentSchema.safeParse(EVERY_KIND_DOCUMENT).error?.issues).toBeUndefined()
  })

  it('stands for every translation key except those without a printed text of their own', () => {
    const explainable = extractExplainableKeys(EVERY_KIND_DOCUMENT)
    expect([...explainable, ...WITHOUT_ONE_TEXT].sort()).toEqual(extractTranslationKeys(EVERY_KIND_DOCUMENT))
  })

  it('writes a new text into the very field the key was read from', () => {
    const block = (doc: EbookChapterDocument) => doc.pages[0]!.blocks
    const printed = extractPrintedTexts(EVERY_KIND_DOCUMENT)
    const changed = block(EVERY_KIND_DOCUMENT).map((entry) => mapPrintedTexts(entry, (key) => `new ${key}`))
    const read = extractPrintedTexts({ pages: [{ blocks: changed }] })
    expect([...read.keys()]).toEqual([...printed.keys()])
    for (const [key, text] of read) expect(text).toBe(`new ${key}`)
  })

  it('keeps the block itself when nothing changes', () => {
    for (const entry of EVERY_KIND_DOCUMENT.pages[0]!.blocks) expect(mapPrintedTexts(entry, () => undefined)).toBe(entry)
  })
})

describe('localizeExplanation', () => {
  const input = (lang: keyof typeof layers) => ({ translations: layers[lang], sourceTranslations: layers, language: lang })

  it('returns the very same objects for a chapter that does not mark its explanations', () => {
    const doc = documentWith()
    const result = localizeExplanation(doc, input('vi'))
    expect(result.document).toBe(doc)
    expect(result.translations).toBe(vi_)
    expect(result.sourceTranslations).toBe(layers)
    expect(result.languages).toBeUndefined()
  })

  it('replaces printed explanations by key and leaves the learning content alone', () => {
    const [h1, k1, n1] = localizeExplanation(explained(), input('vi')).document.pages[0]!.blocks
    expect(h1).toMatchObject({ payload: { title: 'Thì' } })
    expect(k1).toMatchObject({ payload: { title: '시제' } })
    expect(n1).toMatchObject({ payload: { body: 'Dùng **-았/었-** cho quá khứ.' } })
  })

  it('never touches answers, options or ids', () => {
    const before = explained()
    const after = localizeExplanation(before, input('vi')).document
    const pick = (doc: EbookChapterDocument) => {
      const block = doc.pages[0]!.blocks[5]!
      return block.kind === 'exercise-choice' ? block.payload.items : undefined
    }
    expect(pick(after)).toEqual(pick(before))
  })

  it('keeps the printed text when the chosen language lacks it, and says which language that is', () => {
    const { [NOTE]: _gone, ...withoutNote } = vi_
    const result = localizeExplanation(explained(), { translations: withoutNote, sourceTranslations: layers, language: 'vi' })
    expect(result.document.pages[0]!.blocks[2]).toMatchObject({ payload: { body: 'Use **-았/었-** for the past.' } })
    expect(result.languages?.get(NOTE)).toBe('en')
    expect(result.languages?.get(TITLE)).toBe('vi')
  })

  it('uses the layer of the printed language for a text the book leaves empty', () => {
    const { [CELL]: _gone, ...withoutCell } = vi_
    const result = localizeExplanation(explained(), { translations: withoutCell, sourceTranslations: layers, language: 'vi' })
    expect(result.translations[CELL]).toBe('went')
    expect(result.languages?.get(CELL)).toBe('en')
  })

  it('keeps the printed words when the reader picks the printed language', () => {
    const result = localizeExplanation(explained(), {
      translations: { ...en, [NOTE]: 'A layer that words it differently.' },
      sourceTranslations: layers,
      language: 'en',
    })
    expect(result.document.pages[0]!.blocks[2]).toMatchObject({ payload: { body: 'Use **-았/었-** for the past.' } })
  })

  it('keeps the identity of a page without explanations', () => {
    const doc = ebookChapterDocumentSchema.parse({
      ...explained(),
      pages: [
        ...explained().pages,
        { pageId: 'p2', pageOrder: 2, pageLabel: '11', pageKind: 'practice', blocks: [{ blockId: 'k2', kind: 'section-heading', payload: { title: '연습', level: 2 } }] },
      ],
    })
    expect(localizeExplanation(doc, input('vi')).document.pages[1]).toBe(doc.pages[1])
  })
})

describe('drawing a chapter that marks its explanations', () => {
  const draw = (doc: EbookChapterDocument, overrides: Partial<EbookRuntimeHost> = {}) =>
    render(
      <EbookChapterRenderer
        document={doc}
        host={makeExplanationHost({ translationLang: 'vi', translations: vi_, sourceTranslations: layers, ...overrides })}
      />,
    ).container

  it('shows one language for the explanations and keeps the Korean with its meaning', () => {
    const text = draw(explained()).textContent
    for (const shown of ['Thì', 'Chỉ có ở lớp dịch.', 'Nghĩa', 'Chọn đáp án đúng.', '시제', '갔어요', 'đã đi (lịch sự)']) expect(text).toContain(shown)
    for (const gone of ['Tenses', 'Use ', 'Printed only as a layer.', 'Meaning', 'Choose the correct answer.', 'went']) expect(text).not.toContain(gone)
  })

  it('keeps the explanations when the reader hides the translations', () => {
    const text = draw(explained(), { showTranslation: false }).textContent
    for (const shown of ['Thì', 'Chỉ có ở lớp dịch.', 'Nghĩa', 'đã đi', 'Chọn đáp án đúng.']) expect(text).toContain(shown)
    expect(text).not.toContain('đã đi (lịch sự)')
  })

  it('draws no explanation twice', () => {
    const text = draw(explained()).textContent ?? ''
    expect(text.split('Chọn đáp án đúng.')).toHaveLength(2)
    expect(text.split('Nghĩa')).toHaveLength(2)
  })

  it('runs the step again only when the language changes, not for an answer', () => {
    const doc = explained()
    const readPages = vi.fn(() => doc.pages)
    const watched = Object.defineProperty({ ...doc }, 'explanation', { enumerable: true, get: () => (readPages(), doc.explanation) })
    const host = makeExplanationHost({ translationLang: 'vi', translations: vi_, sourceTranslations: layers })
    const view = render(<EbookChapterRenderer document={watched} host={host} />)
    const first = readPages.mock.calls.length
    view.rerender(<EbookChapterRenderer document={watched} host={{ ...host, answers: { q1: { value: { kind: 'choice', optionIds: ['o1'] }, exerciseVersion: 1 } } }} />)
    expect(readPages.mock.calls.length).toBe(first)
    view.rerender(<EbookChapterRenderer document={watched} host={{ ...host, translationLang: 'en', translations: en }} />)
    expect(readPages.mock.calls.length).toBeGreaterThan(first)
  })
})
