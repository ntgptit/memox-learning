import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  checkTranslationKeyCoverage,
  ebookChapterDocumentSchema,
  extractMediaAssetIds,
  extractRequiredTranslationKeys,
  extractTranslationKeys,
  gradeExerciseBlock,
  parseTranslationKey,
  translationKey,
  type EbookChapterDocument,
  type EbookContentBlock,
  type EbookExerciseBlock,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-10', chapterId: 'ch-10', revisionId: 'rev-10' },
    t: (key) => key,
    controls: {
      Button: ({ children, onClick, disabled, type = 'button', ariaLabel }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel }) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
      Textarea: ({ value, onChange, ariaLabel }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />,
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
    ...overrides,
  }
}

describe('C10 & C11: cue-table rich cells, rowSpan/colSpan, responsive groups, and new translation keys', () => {
  it('parses and extracts all C11 translation keys (cell, footnote, badge, columnGroup, label)', () => {
    expect(parseTranslationKey('cell:tbl-1:c1')).toEqual({ scope: 'cell', id: 'tbl-1:c1' })
    expect(parseTranslationKey('cell:tbl-1')).toBeNull()
    expect(parseTranslationKey('columnGroup:tbl-1:0')).toEqual({ scope: 'columnGroup', id: 'tbl-1:0' })
    expect(parseTranslationKey('columnGroup:tbl-1')).toBeNull()
    expect(parseTranslationKey('footnote:tbl-1')).toEqual({ scope: 'footnote', id: 'tbl-1' })
    expect(parseTranslationKey('badge:h-1')).toEqual({ scope: 'badge', id: 'h-1' })
    expect(parseTranslationKey('label:ex-1')).toEqual({ scope: 'label', id: 'ex-1' })

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '22',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'h-1',
              kind: 'section-heading',
              payload: { badge: '문법 1', title: '명사', level: 2 },
            },
            {
              blockId: 'ex-1',
              kind: 'example-box',
              payload: { label: '보기', lines: [{ lineId: 'el-1', text: '책이에요.' }] },
            },
            {
              blockId: 'tbl-1',
              kind: 'cue-table',
              payload: {
                badge: '불규칙',
                footnote: '* 예외가 있습니다.',
                columnGroups: [
                  { label: '현재', span: 2 },
                  { label: '과거', span: 2 },
                ],
                headers: ['어간', '예', '어간', '예'],
                headerCells: [
                  { cellId: 'hc-1', text: '어간' },
                  { cellId: 'hc-2', text: '예' },
                  { cellId: 'hc-3', text: '어간' },
                  { cellId: 'hc-4', text: '예' },
                ],
                rows: [
                  {
                    lineId: 'r-1',
                    cells: [
                      { cellId: 'c-1', text: '가다' },
                      { cellId: 'c-2', text: '가요' },
                      { cellId: 'c-3', text: '가다' },
                      { cellId: 'c-4', text: '갔어요' },
                    ],
                  },
                  {
                    lineId: 'r-2',
                    cells: ['오다', '와요', '오다', '왔어요'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    const keys = extractTranslationKeys(doc)
    expect(keys).toEqual(
      expect.arrayContaining([
        translationKey.badge('h-1'),
        translationKey.label('ex-1'),
        translationKey.badge('tbl-1'),
        translationKey.footnote('tbl-1'),
        translationKey.columnGroup('tbl-1', 0),
        translationKey.columnGroup('tbl-1', 1),
        translationKey.cell('tbl-1', 'hc-1'),
        translationKey.cell('tbl-1', 'c-1'),
        translationKey.line('r-2'),
      ]),
    )
    // Cell-translated row r-1 does NOT require or emit line:r-1; row-translated r-2 still requires line:r-2
    expect(keys).not.toContain(translationKey.line('r-1'))
    const required = extractRequiredTranslationKeys(doc)
    expect(required).not.toContain(translationKey.line('r-1'))
    expect(required).toContain(translationKey.line('r-2'))

    const cov = checkTranslationKeyCoverage(doc, {
      'badge:h-1': 'Grammar 1',
      'label:ex-1': 'Example',
      'badge:tbl-1': 'Irregular',
      'footnote:tbl-1': '* Exceptions apply.',
      'columnGroup:tbl-1:0': 'Present',
      'columnGroup:tbl-1:1': 'Past',
      'cell:tbl-1:hc-1': 'Stem',
      'cell:tbl-1:c-1': 'to go',
      'line:el-1': 'It is a book.',
      'line:r-2': 'come',
    })
    expect(cov).toEqual({ missing: [], unexpected: [], malformed: [] })

    // Providing both line:r-1 and cell:tbl-1:c-1 flags line:r-1 as unexpected
    const conflictCov = checkTranslationKeyCoverage(doc, {
      'cell:tbl-1:c-1': 'to go',
      'line:el-1': 'It is a book.',
      'line:r-1': 'duplicate row translation',
      'line:r-2': 'come',
    })
    expect(conflictCov.unexpected).toEqual(['line:r-1'])
  })

  it('validates rowSpan/colSpan grid coverage, prevents overlap, and forbids combining with group/subGroup', () => {
    const makeDoc = (rows: unknown[], headers = ['A', 'B', 'C']): EbookChapterDocument =>
      ({
        schemaVersion: 1,
        templateKey: 'korean-grammar-in-use/beginner',
        pages: [
          {
            pageId: 'p1',
            pageOrder: 1,
            pageLabel: '23',
            pageKind: 'lesson',
            blocks: [
              {
                blockId: 't-span',
                kind: 'cue-table',
                payload: { headers, rows },
              },
            ],
          },
        ],
      }) as EbookChapterDocument

    // Valid 2x3 table with rowSpan=2 on col 0 and colSpan=2 on row 1 cols 1-2
    const valid = makeDoc([
      { lineId: 'r1', cells: [{ text: '합침', rowSpan: 2 }, 'B1', 'C1'] },
      { lineId: 'r2', cells: [{ text: '가로합침', colSpan: 2 }] },
    ])
    expect(ebookChapterDocumentSchema.safeParse(valid).success).toBe(true)

    // Invalid: row 2 has too few cells (leaves col 2 uncovered)
    const shortRow = makeDoc([
      { lineId: 'r1', cells: [{ text: '합침', rowSpan: 2 }, 'B1', 'C1'] },
      { lineId: 'r2', cells: ['B2'] },
    ])
    expect(ebookChapterDocumentSchema.safeParse(shortRow).success).toBe(false)

    // Invalid: overlap when row 1 col 1 has rowSpan=2 and row 2 col 0 has colSpan=2
    const overlap = makeDoc([
      { lineId: 'r1', cells: ['A1', { text: 'B1', rowSpan: 2 }, 'C1'] },
      { lineId: 'r2', cells: [{ text: 'AB2', colSpan: 2 }, 'C2'] },
    ])
    expect(ebookChapterDocumentSchema.safeParse(overlap).success).toBe(false)

    // Invalid: rowSpan overflows row count
    const overflow = makeDoc([{ lineId: 'r1', cells: [{ text: 'A1', rowSpan: 2 }, 'B1', 'C1'] }])
    expect(ebookChapterDocumentSchema.safeParse(overflow).success).toBe(false)

    // Invalid: mixing rowSpan with group
    const mixedGroup = makeDoc([
      { lineId: 'r1', group: 'g1', cells: ['G', { text: 'BC', colSpan: 2 }] },
      { lineId: 'r2', group: 'g1', cells: ['G', 'B2', 'C2'] },
    ])
    expect(ebookChapterDocumentSchema.safeParse(mixedGroup).success).toBe(false)
  })

  it('extracts media from rich cue-table cells/lines/headerCells and treats cue-table as material media in grading', () => {
    const tableBlock: EbookContentBlock = {
      blockId: 't-sit',
      kind: 'cue-table',
      payload: {
        audioCue: { cueId: 'cue-ts', assetId: 'aud-ts', trackKey: 'track-010', label: 'Track 10' },
        headers: ['상황', '대화'],
        headerCells: [
          { cellId: 'hc1', text: '상황', assetId: 'img-h1', alt: '헤더 그림' },
          { cellId: 'hc2', text: '대화' },
        ],
        rows: [
          {
            lineId: 'r1',
            cells: [
              { cellId: 'c1', text: '아침', assetId: 'img-c1', alt: '아침 그림', tone: 'soft' },
              {
                cellId: 'c2',
                text: '',
                lines: [
                  { lineId: 'cl-1', text: '일어나요.', assetId: 'img-cl1', alt: '기상 그림' },
                ],
              },
            ],
          },
        ],
      },
    }
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '24', pageKind: 'lesson', blocks: [tableBlock] }],
    }
    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    expect(extractMediaAssetIds(doc)).toEqual(['aud-ts', 'img-c1', 'img-cl1', 'img-h1'])

    const ex: EbookExerciseBlock = {
      blockId: 'ex-1',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: {
        items: [
          {
            itemId: 'q1',
            materialBlockIds: ['t-sit'],
            options: [
              { optionId: 'o1', label: '① 가' },
              { optionId: 'o2', label: '② 나' },
            ],
            correctOptionIds: ['o1'],
          },
        ],
      },
    }
    const graded = gradeExerciseBlock(
      ex,
      { q1: { kind: 'choice', optionIds: ['o1'] } },
      { availableMediaAssetIds: new Set(['aud-ts', 'img-h1', 'img-c1']), materialBlocksById: new Map([['t-sit', tableBlock]]) },
    )
    expect(graded.items[0]?.status).toBe('unavailable_media')
  })

  it('always shows translation for empty-text cue-table cells even when showTranslation is off (D1), renders rowHeader, and stacks repeating columnGroups on mobile', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '25',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 't-rep',
              kind: 'cue-table',
              payload: {
                rowHeader: true,
                columnGroups: [
                  { label: '', span: 1 },
                  { label: '현재', span: 2 },
                  { label: '과거', span: 2 },
                ],
                headers: ['분류', '형태', '예문', '형태', '예문'],
                rows: [
                  {
                    lineId: 'r1',
                    cells: [
                      { cellId: 'c-role', text: '', tone: 'accent' },
                      { cellId: 'c-p1', text: '-아요' },
                      { cellId: 'c-p2', text: '가요' },
                      { cellId: 'c-k1', text: '-았어요' },
                      { cellId: 'c-k2', text: '갔어요' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const host = makeHost({
      showTranslation: false,
      translationLang: 'en',
      translations: {
        'cell:t-rep:c-role': 'Meaning',
        'cell:t-rep:c-p2': 'go',
        'columnGroup:t-rep:1': 'Present',
        'columnGroup:t-rep:2': 'Past',
      },
    })

    const { container } = render(<EbookChapterRenderer document={doc} host={host} volume={null} mode="reading" />)
    // Empty-text cell ALWAYS renders its translation even when showTranslation=false
    expect(container.textContent).toContain('Meaning')
    // Non-empty cell hides translation when showTranslation=false
    expect(container.textContent).not.toContain('go')
    // rowHeader uses <th scope="row">
    expect(container.querySelector('tbody th[scope="row"]')?.getAttribute('data-cell-tone')).toBe('accent')
    // Repeating columnGroups renders mobile stacked view
    expect(container.querySelector('[data-mobile-group-stack="true"]')).not.toBeNull()
  })

  it('keeps columnGroups visible when headerHidden is true and hides only the column-header row', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '26',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 't-hid',
              kind: 'cue-table',
              payload: {
                headerHidden: true,
                columnGroups: [
                  { label: '-이-', span: 2 },
                  { label: '-히-', span: 2 },
                ],
                headers: ['기본형', '사동형', '기본형', '사동형'],
                rows: [
                  {
                    lineId: 'rh-1',
                    cells: [
                      { cellId: 'ch-1', text: '보다' },
                      { cellId: 'ch-2', text: '보이다' },
                      { cellId: 'ch-3', text: '먹다' },
                      { cellId: 'ch-4', text: '먹히다' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          translations: {
            'cell:t-hid:ch-1': 'see',
            'line:rh-1': 'should not double print',
          },
        })}
        volume={null}
        mode="reading"
      />,
    )
    const groupRow = container.querySelector('tr[data-table-column-groups]')
    expect(groupRow).not.toBeNull()
    expect(groupRow?.className).not.toContain('sr-only')
    const headerRow = groupRow?.nextElementSibling
    expect(headerRow?.className).toContain('sr-only')
    expect(container.textContent).toContain('see')
    expect(container.textContent).not.toContain('should not double print')
  })
})
