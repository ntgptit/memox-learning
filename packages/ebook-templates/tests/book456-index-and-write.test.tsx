import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { BOOK456_SCHEMA_A_PAGE, BOOK456_SCHEMA_A_TRANSLATIONS_VI } from '../fixtures/korean-general-book456-schema-a.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  checkTranslationKeyCoverage,
  ebookChapterDocumentSchema,
  findDuplicateItemIndexIssues,
  findUnexpectedLocalizedText,
  leadingItemIndexPrefix,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-5',
    pages: [{ pageId: 'p-191', pageOrder: 1, pageLabel: '191', pageKind: 'exercise', blocks }],
  }
}

function writeBlock(prompt: string): EbookBlock {
  return {
    kind: 'exercise-write',
    blockId: 'wr',
    exerciseVersion: 1,
    payload: { items: [{ itemId: 'wr-1', prompt }] },
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: () => null,
      Textarea: () => null,
    },
    resolveMediaUrl: () => null,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translationLang: 'vi',
    translations: {},
    ...overrides,
  }
}

describe('S9a circled numbers: only a standalone number is an item index', () => {
  it.each([
    ['(1) 사과', '(1)'],
    ['（2）사과', '（2）'],
    ['① 사과', '①'],
    ['⑳ 사과', '⑳'],
    ['㉑ 사과', '㉑'],
    ['❶ 사과', '❶'],
    ['①', '①'],
    ['  ② ', '②'],
    ['①\n사과', '①'],
    ['①. 사과', '①'],
    ['①) 사과', '①'],
    ['1) 사과', '1)'],
    ['1. 사과', '1.'],
    ['  3) 사과', '3)'],
    ['[4] 사과', '[4]'],
  ])('still flags %j', (text, prefix) => {
    expect(leadingItemIndexPrefix(text)).toBe(prefix)
  })

  it.each(['②단락', '①단락의 내용', '③번', '❷과', '1시에 만나요', '1.5배', 'ⓐ 시계', '사과 (1)', ''])('accepts %j', (text) => {
    expect(leadingItemIndexPrefix(text)).toBeNull()
  })

  it('lets a paragraph label through every auto-numbered field and its translation', () => {
    const doc = docOf(writeBlock('②단락의 중심 내용을 쓰세요.'))
    expect(findDuplicateItemIndexIssues(doc, { [translationKey.itemPrompt('wr', 'wr-1')]: '③단락 tóm tắt' })).toEqual([])
    expect(findDuplicateItemIndexIssues(docOf(writeBlock('② 중심 내용을 쓰세요.'))).map((issue) => issue.prefix)).toEqual(['②'])
  })
})

describe('S9b exercise-write item prompt keeps its line breaks', () => {
  it('renders the source and translated prompt with preserved line breaks', () => {
    const host = makeHost({ translations: { [translationKey.itemPrompt('wr', 'wr-1')]: 'Dòng một\nDòng hai' } })
    const { container } = render(<EbookChapterRenderer document={docOf(writeBlock('첫째 줄\n둘째 줄'))} host={host} />)
    const source = [...container.querySelectorAll('span')].find((el) => el.textContent === '첫째 줄\n둘째 줄')
    expect(source?.className).toContain('whitespace-pre-line')
    const translated = [...container.querySelectorAll('span')].find((el) => el.textContent === 'Dòng một\nDòng hai')
    expect(translated?.className).toContain('whitespace-pre-line')
  })
})

describe('Dev Lab fixture of schema extensions S1, S2, S3, S5, S9', () => {
  const doc: EbookChapterDocument = { schemaVersion: 1, templateKey: 'korean-general/book-3', pages: [BOOK456_SCHEMA_A_PAGE] }

  it('passes the schema, the numbering guard, the language guard and the translation keys', () => {
    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    expect(findDuplicateItemIndexIssues(doc, BOOK456_SCHEMA_A_TRANSLATIONS_VI)).toEqual([])
    expect(findUnexpectedLocalizedText(doc)).toEqual([])
    const coverage = checkTranslationKeyCoverage(doc, BOOK456_SCHEMA_A_TRANSLATIONS_VI, [])
    expect([coverage.unexpected, coverage.malformed]).toEqual([[], []])
  })

  it('renders every new shape', () => {
    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost({ translations: BOOK456_SCHEMA_A_TRANSLATIONS_VI })} />)
    expect(container.querySelectorAll('[data-exercise-part="b456a-set-p2"] [data-table-check]')).toHaveLength(6)
    expect(container.querySelectorAll('[data-table-column-groups]')).toHaveLength(2)
    expect(container.querySelectorAll('td[rowspan="2"]')).toHaveLength(2)
  })
})
