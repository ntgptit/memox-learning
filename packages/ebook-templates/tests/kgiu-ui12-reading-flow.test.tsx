import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import { exampleBoxBlockSchema, speakingDrillBlockSchema } from '../src/core/schema/blocks.ts'
import type { EbookBlock, EbookChapterDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

const SERIES = join(import.meta.dirname, '..', 'src', 'series', 'korean-grammar-in-use', 'styles')
const css = (name: string) => readFileSync(join(SERIES, name), 'utf8')

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u12', chapterId: 'ch-u12', revisionId: 'rev-u12' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick }) => <button type="button" onClick={onClick}>{children}</button>,
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: (id) => `https://media.example/${id}.webp`,
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translationLang: 'en',
    translations: {},
  }
}

async function draw(level: string, blocks: unknown[]) {
  const volume = await loadVolumeDefinition(`korean-grammar-in-use/${level}`)
  const document = {
    schemaVersion: 1,
    templateKey: `korean-grammar-in-use/${level}`,
    pages: [{ pageId: 'p1', pageLabel: '1', blocks: blocks as EbookBlock[] }],
  } as unknown as EbookChapterDocument
  return render(<EbookChapterRenderer document={document} host={makeHost()} volume={volume!} mode="crafted" />).container
}

const text = (value: string) => ({ kind: 'text', text: value })
const blank = (blankId: string, extra: Record<string, unknown> = {}) => ({ kind: 'blank', blankId, acceptedAnswers: ['가요'], ...extra })
const fill = (items: unknown[]) => ({ blockId: 'fill', kind: 'exercise-fill', blockVersion: 1, payload: { prompt: '쓰세요.', items } })

describe('A1: a "\\n" in a line of an exercise-fill is a line break', () => {
  it('starts a new text row in the text column and names the speaker once', async () => {
    const el = await draw('beginner', [
      fill([{ itemId: 'i1', lines: [{ lineId: 'l1', speaker: '가', segments: [text('첫 줄이에요.\n둘째 줄에 '), blank('b1'), text('.\n셋째 줄이에요.')] }] }]),
    ])
    const rows = [...el.querySelectorAll('.eb-f-text')]
    expect(rows.map((row) => row.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['첫 줄이에요.', expect.stringContaining('둘째 줄에'), '셋째 줄이에요.'])
    expect(rows[1]!.querySelector('input, textarea')).not.toBeNull()
    expect(el.querySelectorAll('.eb-f-who')).toHaveLength(1)
  })

  it('keeps every other printed line break through one inherited rule', () => {
    expect(css('reading-flow.css')).toMatch(/\[data-block-kind\] \{\s*white-space: pre-line;/)
  })
})

describe('A3: pages keep their real height, so a jump to a page is right the first time', () => {
  it('never estimates page heights', () => {
    expect(css('series.css')).not.toMatch(/content-visibility|contain-intrinsic/)
  })
})

describe('A4: a labelled model answer is one underlined run', () => {
  it('draws the whole answer in one marked element', async () => {
    const el = await draw('advanced', [
      fill([{ itemId: 'i1', lines: [{ lineId: 'l1', segments: [text('내일 '), blank('b1', { label: '(1)', given: true, acceptedAnswers: ['같이 영화라도 볼래요'] }), text('?')] }] }]),
    ])
    const marks = [...el.querySelectorAll('[data-given] .eb-given-answer')]
    expect(marks.map((mark) => mark.textContent)).toEqual(['같이 영화라도 볼래요'])
  })
})

describe('A5 / K62: example columns read one column after the other', () => {
  const line = (lineId: string, value: string, column?: number, speaker?: string) => ({ lineId, text: value, column, speaker })
  const box = (lines: unknown[], columns: number | undefined = 2) => ({
    blockId: 'ex', kind: 'example-box', blockVersion: 1, appearance: 'prose', payload: { columns, lines },
  })
  const good = [line('a', '하나 → 하나로', 1), line('b', '먼저 갈까요?', 1, 'A'), line('c', '둘 → 둘로', 2), line('d', '늦었어요.', 2, 'A'), line('e', '괜찮아요.', 2, 'B')]

  it('puts each column in the DOM as one run', async () => {
    const el = await draw('beginner', [box(good)])
    const columns = [...el.querySelectorAll('[data-example-column]')]
    expect(columns.map((col) => col.querySelectorAll('.eb-example-line').length)).toEqual([2, 3])
    expect(el.querySelector<HTMLElement>('[data-example-columns]')!.style.getPropertyValue('--eb-example-rows')).toBe('3')
  })

  it('needs columns, a column on every line, and a column that exists', () => {
    expect(exampleBoxBlockSchema.safeParse(box(good)).success).toBe(true)
    expect(exampleBoxBlockSchema.safeParse({ ...box(good), payload: { lines: good } }).success).toBe(false)
    expect(exampleBoxBlockSchema.safeParse(box([...good, line('f', '빠진 줄')])).success).toBe(false)
    expect(exampleBoxBlockSchema.safeParse(box([...good, line('f', '셋째', 3)])).success).toBe(false)
  })
})

describe('A7: a lesson band only bleeds to the top when it opens the page', () => {
  it('drops the negative margin after another block', () => {
    expect(css('reading-flow.css')).toMatch(/\[data-block\]:not\(:first-child\) \[data-kgiu-lesson-band\]\[data-kgiu-lesson-band\] \{\s*margin-top: 0;/)
  })
})

describe('A8 / K65: the model picture of a speaking drill says what it shows', () => {
  it('reads modelAlt', async () => {
    const drill = {
      blockId: 'dr', kind: 'speaking-drill', blockVersion: 1,
      payload: { modelLines: [{ lineId: 'm1', speaker: '가', text: '누구예요?' }], modelAssetId: 'pic-1', modelAlt: '사진을 보는 두 사람' },
    }
    expect(speakingDrillBlockSchema.parse(drill).payload.modelAlt).toBe('사진을 보는 두 사람')
    const el = await draw('intermediate', [drill])
    expect(el.querySelector('img[data-media-slot="pic-1"]')?.getAttribute('alt')).toBe('사진을 보는 두 사람')
  })
})

describe('A9: an empty corner head is drawn as one grey corner', () => {
  const table = (headers: string[], columnGroups: unknown[]) => ({
    blockId: 'tb', kind: 'cue-table', blockVersion: 1, appearance: 'rule',
    payload: { headers, columnGroups, rowHeader: true, rows: [{ rowId: 'r1', cells: ['사물', '이것'] }] },
  })
  it('marks the shell only when the first group and its head have no words', async () => {
    const groups = [{ label: '', span: 1 }, { label: '가까운 것', span: 1 }]
    const el = await draw('beginner', [table(['·', '이'], groups)])
    expect(el.querySelector('[data-kgiu-corner="empty"]')).not.toBeNull()
    cleanup()
    const other = await draw('beginner', [table(['종류', '이'], groups)])
    expect(other.querySelector('[data-kgiu-corner]')).toBeNull()
  })
})
