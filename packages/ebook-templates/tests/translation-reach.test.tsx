import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookAnswerState,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import { ebookChapterDocumentSchema, type EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

/** A translation the book carries has to reach the learner, and must not give away an answer on the way. */
afterEach(cleanup)

const GENERAL_BOOKS = [1, 2, 3, 4, 5, 6].map((n) => `korean-general/book-${String(n)}`)
const answered = (value: string, checked: boolean): EbookAnswerState => ({ value: { kind: 'text', value }, exerciseVersion: 1, checked })

function makeHost(translations: Record<string, string>, answers: Record<string, EbookAnswerState> = {}, showTranslation = true): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-tr', chapterId: 'ch-tr', revisionId: 'rev-tr' },
    sourceLang: 'ko',
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled }) => (
        <button type="button" onClick={onClick} disabled={disabled}>
          {children}
        </button>
      ),
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: () => null,
    answers,
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation,
    translationLang: 'vi',
    translations,
  }
}

function docOf(templateKey: string, blocks: readonly unknown[]): EbookChapterDocument {
  return ebookChapterDocumentSchema.parse({
    schemaVersion: 1,
    templateKey,
    templateVersion: 1,
    chapterMeta: { chapterNumber: 1, title: '소개' },
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'exercise', blocks }],
  })
}

async function draw(
  templateKey: string,
  blocks: readonly unknown[],
  host: EbookRuntimeHost,
  mode: 'crafted' | 'reading' = 'crafted',
): Promise<string> {
  const doc = docOf(templateKey, blocks)
  const volume = await loadVolumeDefinition(templateKey)
  const { container } = render(<EbookChapterRenderer document={doc} host={host} volume={volume} mode={mode} />)
  const text = container.textContent
  cleanup()
  return text
}

const TITLED_BLOCKS = [
  { blockId: 'note', kind: 'page-note', payload: { tone: 'info', title: '생각해 보기' } },
  { blockId: 'gram', kind: 'grammar-box', payload: { title: '-(으)ㄴ', pattern: 'V-(으)ㄴ', examples: [{ lineId: 'g1', text: '본 영화' }] } },
  { blockId: 'words', kind: 'vocab-grid', payload: { title: '집', entries: [{ vocabId: 'w1', term: '방' }] } },
  { blockId: 'gloss', kind: 'glossary-box', payload: { title: '새 단어', entries: [{ vocabId: 'w2', term: '문' }] } },
  { blockId: 'read', kind: 'reading-passage', payload: { title: '김민준', paragraphs: [{ lineId: 'r1', text: '안녕하세요.' }] } },
  ...[
    'default', 'id-card', 'blog-post', 'memo', 'letter', 'sms', 'ticket', 'notice', 'profile-form', 'business-card', 'phone-memo', 'survey-form',
    'flyer', 'headline-clipping', 'web-board', 'classified-ad', 'lyrics', 'invitation', 'news-article',
  ].map((variant, idx) => ({
    blockId: `card-${String(idx)}`,
    kind: 'artifact-card',
    payload: { variant, title: `제목 ${String(idx)}`, lines: [{ lineId: `card-line-${String(idx)}`, text: `내용 ${String(idx)}` }] },
  })),
]

describe('printed titles and card lines', () => {
  it.each(GENERAL_BOOKS)('draws every translation the book carries: %s', async (templateKey) => {
    const translations: Record<string, string> = {}
    for (const block of TITLED_BLOCKS) translations[`block:${block.blockId}`] = `Tựa ${block.blockId}.`
    for (let idx = 0; idx < TITLED_BLOCKS.length - 5; idx += 1) translations[`line:card-line-${String(idx)}`] = `Dòng ${String(idx)}.`
    for (const mode of ['crafted', 'reading'] as const) {
      const text = await draw(templateKey, TITLED_BLOCKS, makeHost(translations), mode)
      expect(Object.values(translations).filter((value) => !text.includes(value)), mode).toEqual([])
    }
  })

  it('draws none of them while translations are off', async () => {
    const text = await draw('korean-general/book-2', TITLED_BLOCKS, makeHost({ 'block:gram': 'Vĩ tố', 'block:words': 'Nhà' }, {}, false))
    expect(text).not.toContain('Vĩ tố')
    expect(text).not.toContain('Nhà')
  })
})

describe('questions', () => {
  const choice = {
    blockId: 'ch',
    kind: 'exercise-choice',
    exerciseVersion: 1,
    payload: {
      items: [
        { itemId: 'q1', prompt: '언제 만납니까?', options: [{ optionId: 'a', label: '월' }, { optionId: 'b', label: '화' }], correctOptionIds: ['a'] },
        { itemId: 'q2', options: [{ optionId: 'c', label: '월' }, { optionId: 'd', label: '화' }], correctOptionIds: ['c'] },
      ],
    },
  }

  it('reads the translation of a printed question from its item key', async () => {
    const text = await draw('korean-general/book-1', [choice], makeHost({ 'item:q1': 'Khi nào gặp?', 'item:q2': 'Câu không in đề' }))
    expect(text).toContain('Khi nào gặp?')
    expect(text).not.toContain('Câu không in đề')
  })

  it('prefers the key of the question itself', async () => {
    const text = await draw('korean-general/book-1', [choice], makeHost({ 'item:q1': 'Ý của cả câu', 'itemPrompt:ch:q1': 'Khi nào gặp?' }))
    expect(text).toContain('Khi nào gặp?')
    expect(text).not.toContain('Ý của cả câu')
  })
})

describe('matching rows and speaking cues', () => {
  const match = (labels: readonly string[], labelHidden = false) => ({
    blockId: 'ma',
    kind: 'exercise-match',
    exerciseVersion: 1,
    payload: {
      leftItems: labels.map((label, idx) => ({ itemId: `l${String(idx)}`, label, ...(labelHidden ? { labelHidden, assetId: `row-${String(idx)}` } : {}) })),
      rightOptions: [{ optionId: 'r0', label: '병원' }, { optionId: 'r1', label: '학교' }],
      pairs: labels.map((_, idx) => ({ itemId: `l${String(idx)}`, optionId: `r${String(idx)}` })),
    },
  })
  const rows = { 'item:l0': 'Tôi bị cảm.', 'item:l1': 'Tôi học bài.' }

  it('draws the translation of a printed row', async () => {
    for (const mode of ['crafted', 'reading'] as const) {
      const text = await draw('korean-general/book-1', [match(['감기에 걸렸어요.', '공부를 해요.'])], makeHost(rows), mode)
      expect(text).toContain('Tôi bị cảm.')
      expect(text).toContain('Tôi học bài.')
    }
  })

  it('draws none for a name that every row repeats, nor for a hidden one', async () => {
    expect(await draw('korean-general/book-1', [match(['듣기', '듣기'])], makeHost(rows))).not.toContain('Tôi')
    expect(await draw('korean-general/book-1', [match(['감기에 걸렸어요.', '공부를 해요.'], true)], makeHost(rows))).not.toContain('Tôi')
  })

  it('draws the translation of the cue chips of a speaking drill', async () => {
    const drill = {
      blockId: 'dr',
      kind: 'speaking-drill',
      payload: { modelLines: [{ lineId: 'm1', text: '안녕?' }], cuePairs: [{ itemId: 'c1', chips: ['식당', '한 시'] }] },
    }
    for (const mode of ['crafted', 'reading'] as const) {
      expect(await draw('korean-general/book-1', [drill], makeHost({ 'item:c1': 'nhà hàng / một giờ' }), mode)).toContain('nhà hàng / một giờ')
    }
  })
})

describe('sentences of a fill exercise', () => {
  const blank = (id: string) => ({ kind: 'blank', blankId: id, acceptedAnswers: ['천 년'] })
  const fill = (layout: 'sentences' | 'dialogue') => ({
    blockId: 'fi',
    kind: 'exercise-fill',
    exerciseVersion: 1,
    payload: {
      layout,
      items: [
        { itemId: 'ctx', isContext: true, segments: [{ kind: 'text', text: '하노이는 어때요?' }] },
        { itemId: 'told', segments: [{ kind: 'text', text: '과거에 ' }, blank('b1'), { kind: 'text', text: ' 동안 수도였어요.' }] },
        { itemId: 'gap', segments: [{ kind: 'text', text: '표는 ' }, blank('b2'), { kind: 'text', text: '원이에요.' }] },
        { itemId: 'prose', segments: [{ kind: 'text', text: '음… ' }, blank('b3')] },
        { itemId: 'one', promptBefore: '언니는', promptAfter: '살입니다.', acceptedAnswers: ['스물'] },
      ],
    },
  })
  const translations = {
    'item:ctx': 'Hà Nội thế nào?',
    'item:told': 'Từng là thủ đô suốt một nghìn năm.',
    'item:gap': 'Giá vé là … won.',
    'item:prose': 'Ừm… một nghìn năm.',
    'item:one': 'Chị gái hai mươi tuổi.',
  }

  it.each(['sentences', 'dialogue'] as const)('keeps back a translation that tells the answer until the answer is locked: %s', async (layout) => {
    const before = await draw('korean-general/book-2', [fill(layout)], makeHost(translations, { 'fi:b1': answered('백 년', false) }))
    expect(before).toContain('Hà Nội thế nào?')
    expect(before).toContain('Giá vé là … won.')
    expect(before).not.toContain('nghìn năm')
    expect(before).not.toContain('hai mươi')

    const after = await draw(
      'korean-general/book-2',
      [fill(layout)],
      makeHost(translations, { 'fi:b1': answered('백 년', true), 'fi:one': answered('스물', true) }),
    )
    expect(after).toContain('Từng là thủ đô suốt một nghìn năm.')
    expect(after).toContain('Chị gái hai mươi tuổi.')
    expect(after).not.toContain('Ừm…')
  })
})
