import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  cueTableCellSchema,
  diffExerciseSemantics,
  ebookBlockSchema,
  exerciseTableCellSchema,
  extractTranslationKeys,
  parseTranslationKey,
  tableRowGroupSpans,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

type CueTableBlock = Extract<EbookBlock, { kind: 'cue-table' }>
type ExerciseTableBlock = Extract<EbookBlock, { kind: 'exercise-table' }>

function groupedCueTable(): CueTableBlock {
  return {
    kind: 'cue-table',
    blockId: 'gc',
    payload: {
      caption: '여행 계획',
      columnGroups: [
        { label: '', span: 2 },
        { label: '오전', span: 1 },
        { label: '오후', span: 1 },
      ],
      headers: ['나라', '도시', '활동', '활동'],
      rows: [
        { lineId: 'gc-r1', group: 'vn', cells: ['베트남', '하노이', '박물관', '시장'] },
        { lineId: 'gc-r2', group: 'vn', cells: ['베트남', '다낭', '바다', '산책'] },
        { lineId: 'gc-r3', group: 'kr', cells: ['한국', '서울', '궁', '공연'] },
        { lineId: 'gc-r4', cells: ['일본', '도쿄', '공원', '쇼핑'] },
      ],
    },
  }
}

function groupedExerciseTable(): ExerciseTableBlock {
  return {
    kind: 'exercise-table',
    blockId: 'gx',
    exerciseVersion: 1,
    payload: {
      prompt: '계획을 쓰세요.',
      columnGroups: [
        { label: '사람', span: 2 },
        { label: '내용', span: 1 },
      ],
      headers: ['이름', '항목', '메모'],
      rows: [
        {
          rowId: 'gx-r1',
          group: 'minjae',
          cells: [
            { kind: 'static', text: '민재' },
            { kind: 'static', text: '문제' },
            { kind: 'input', itemId: 'gx-1', acceptedAnswers: ['시간'] },
          ],
        },
        {
          rowId: 'gx-r2',
          group: 'minjae',
          cells: [
            { kind: 'static', text: '민재' },
            { kind: 'static', text: '의견' },
            { kind: 'input', itemId: 'gx-2' },
          ],
        },
      ],
    },
  }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-4',
    pages: [{ pageId: 'p-185', pageOrder: 1, pageLabel: '185', pageKind: 'exercise', blocks }],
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
    translationLang: 'vi',
    translations: {},
    ...overrides,
  }
}

const legacyCueTablePayload = z.object({
  caption: z.string().trim().min(1).optional(),
  headers: z.array(z.string().trim().min(1)).min(1),
  rows: z.array(z.object({ lineId: z.string(), cells: z.array(cueTableCellSchema) })).min(1),
})

const legacyExerciseTablePayload = z.object({
  prompt: z.string().trim().min(1).optional(),
  headers: z.array(z.string().trim().min(1)).min(1),
  rows: z.array(z.object({ rowId: z.string(), cells: z.array(exerciseTableCellSchema).min(1) })).min(1),
})

describe('S5 grouped tables: schema', () => {
  it('accepts row groups and one tier of column groups on both tables', () => {
    expect(ebookBlockSchema.safeParse(groupedCueTable()).success).toBe(true)
    expect(ebookBlockSchema.safeParse(groupedExerciseTable()).success).toBe(true)
  })

  it('refuses spans that do not cover the headers, split groups, colon group ids and a merged input cell', () => {
    const shortSpan = groupedCueTable()
    shortSpan.payload.columnGroups![1]!.span = 2
    expect(ebookBlockSchema.safeParse(shortSpan).success).toBe(false)

    const zeroSpan = groupedCueTable()
    zeroSpan.payload.columnGroups![0]!.span = 0
    expect(ebookBlockSchema.safeParse(zeroSpan).success).toBe(false)

    const split = groupedCueTable()
    split.payload.rows[3]!.group = 'vn'
    expect(ebookBlockSchema.safeParse(split).success).toBe(false)

    const colon = groupedExerciseTable()
    colon.payload.rows.forEach((row) => (row.group = 'min:jae'))
    expect(ebookBlockSchema.safeParse(colon).success).toBe(false)

    const mergedInput = groupedExerciseTable()
    mergedInput.payload.rows[1]!.cells[0] = { kind: 'input', itemId: 'gx-0' }
    expect(ebookBlockSchema.safeParse(mergedInput).success).toBe(false)

    const emptyRow = groupedCueTable()
    emptyRow.payload.rows[1]!.cells = []
    expect(ebookBlockSchema.safeParse(emptyRow).success).toBe(false)
  })

  it('reads as a flat table on a client that does not know the new fields', () => {
    const cue = legacyCueTablePayload.parse(groupedCueTable().payload)
    expect(cue).not.toHaveProperty('columnGroups')
    expect(cue.rows.map((row) => row.cells[0])).toEqual(['베트남', '베트남', '한국', '일본'])
    expect(cue.rows.every((row) => !('group' in row))).toBe(true)
    const table = legacyExerciseTablePayload.parse(groupedExerciseTable().payload)
    expect(table.rows.map((row) => row.cells.length)).toEqual([3, 3])
    expect(table).not.toHaveProperty('columnGroups')
  })
})

describe('S5 grouped tables: spans, keys and fingerprints', () => {
  it('computes the first-cell spans of adjacent rows in the same group', () => {
    expect(tableRowGroupSpans(groupedCueTable().payload.rows)).toEqual([2, 0, 1, 1])
    expect(tableRowGroupSpans([{ group: 'a' }, { group: 'a' }, { group: 'a' }])).toEqual([3, 0, 0])
    expect(tableRowGroupSpans([{}, {}])).toEqual([1, 1])
  })

  it('adds one translation key per row group of both tables', () => {
    const keys = extractTranslationKeys(docOf(groupedCueTable(), groupedExerciseTable()))
    expect(keys.filter((key) => key.startsWith('rowGroup:'))).toEqual([
      translationKey.rowGroup('gc', 'kr'),
      translationKey.rowGroup('gc', 'vn'),
      translationKey.rowGroup('gx', 'minjae'),
    ])
    expect(parseTranslationKey('rowGroup:gx:minjae')).toEqual({ scope: 'rowGroup', id: 'gx:minjae' })
    expect(parseTranslationKey('rowGroup:gx')).toBeNull()
  })

  it('keeps the exercise version when only the grouping changes', () => {
    const regrouped = groupedExerciseTable()
    delete regrouped.payload.columnGroups
    regrouped.payload.rows.forEach((row) => delete row.group)
    expect(diffExerciseSemantics(docOf(groupedExerciseTable()), docOf(regrouped))).toEqual([])
  })
})

describe('S5 grouped tables: renderer', () => {
  it('merges the first cell of a cue-table group and draws the column group row', () => {
    const host = makeHost({ translations: { [translationKey.rowGroup('gc', 'vn')]: 'Việt Nam' } })
    const { container } = render(<EbookChapterRenderer document={docOf(groupedCueTable())} host={host} />)
    const headRows = [...container.querySelectorAll('thead tr')]
    expect(headRows).toHaveLength(2)
    expect([...headRows[0]!.children].map((cell) => [cell.tagName, cell.getAttribute('colspan'), cell.textContent])).toEqual([
      ['TD', '2', ''],
      ['TH', '1', '오전'],
      ['TH', '1', '오후'],
    ])
    const bodyRows = [...container.querySelectorAll('tbody tr')]
    expect(bodyRows.map((row) => row.children.length)).toEqual([4, 3, 4, 4])
    const merged = bodyRows[0]!.children[0]!
    expect(merged.getAttribute('rowspan')).toBe('2')
    expect(merged.textContent).toBe('베트남Việt Nam')
    expect(bodyRows[2]!.children[0]!.getAttribute('rowspan')).toBeNull()
  })

  it('hides the group translation when translations are off', () => {
    const host = makeHost({ showTranslation: false, translations: { [translationKey.rowGroup('gc', 'vn')]: 'Việt Nam' } })
    const { container } = render(<EbookChapterRenderer document={docOf(groupedCueTable())} host={host} />)
    expect(container.querySelector('tbody td')?.textContent).toBe('베트남')
  })

  it('merges the first cell of an exercise-table group and keeps every answer cell', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(groupedExerciseTable())} host={makeHost()} />)
    const headRows = [...container.querySelectorAll('thead tr')]
    expect([...headRows[0]!.children].map((cell) => [cell.getAttribute('colspan'), cell.textContent])).toEqual([
      ['2', '사람'],
      ['1', '내용'],
    ])
    const bodyRows = [...container.querySelectorAll('tbody tr')]
    expect(bodyRows.map((row) => row.children.length)).toEqual([3, 2])
    expect(bodyRows[0]!.children[0]!.getAttribute('rowspan')).toBe('2')
    expect(container.querySelectorAll('tbody input')).toHaveLength(2)
  })
})
