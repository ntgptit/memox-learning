import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  ebookChapterDocumentSchema,
  extractMediaAssetIds,
  gradeExerciseBlock,
  type EbookChapterDocument,
  type EbookContentBlock,
  type EbookExerciseBlock,
} from '../src/core/schema/index.ts'

afterEach(cleanup)

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-34', chapterId: 'ch-34', revisionId: 'rev-34' },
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
    translations: {
      'line:dl-1': 'Hello.',
      'line:dl-2': 'Hi there.',
      'line:ex-1': 'Look at the clock.',
      'line:ex-2': 'It is nine.',
    },
  }
}

describe('C3 & C4: heading/cue-table audioCue and dialogue/example-box line scenes & groupStart', () => {
  it('validates audioCue on section-heading/cue-table, line assetId/alt/groupStart, duplicate cueIds, and extracts media ids', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '16',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'h1',
              kind: 'section-heading',
              payload: {
                title: '대화 듣기',
                level: 2,
                audioCue: { cueId: 'cue-h1', assetId: 'aud-h1', trackKey: 'track-001', label: 'Track 01' },
              },
            },
            {
              blockId: 't1',
              kind: 'cue-table',
              payload: {
                audioCue: { cueId: 'cue-t1', assetId: 'aud-t1', trackKey: 'track-002', label: 'Track 02' },
                headers: ['숫자', '읽기'],
                rows: [{ lineId: 'r1', cells: ['1', '일'] }],
              },
            },
            {
              blockId: 'd1',
              kind: 'dialogue',
              payload: {
                speakers: [
                  { speakerId: 'a', name: '민수' },
                  { speakerId: 'b', name: '지연' },
                ],
                lines: [
                  { lineId: 'dl-1', speakerId: 'a', text: '안녕하세요.', assetId: 'img-scene-1', alt: '인사하는 두 사람' },
                  { lineId: 'dl-2', speakerId: 'b', text: '네, 안녕하세요.' },
                  { lineId: 'dl-3', speakerId: 'a', text: '잘 지냈어요?', groupStart: true, assetId: 'img-scene-2', alt: '카페에서 이야기' },
                ],
              },
            },
            {
              blockId: 'ex1',
              kind: 'example-box',
              appearance: 'warmup',
              payload: {
                lines: [
                  { lineId: 'ex-1', text: '시계를 봐요.', assetId: 'img-clock', alt: '아홉 시 시계' },
                  { lineId: 'ex-2', text: '아홉 시예요.' },
                  { lineId: 'ex-3', text: '학교에 가요.', groupStart: true },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)
    expect(extractMediaAssetIds(doc)).toEqual(['aud-h1', 'aud-t1', 'img-clock', 'img-scene-1', 'img-scene-2'])

    // Duplicate cueId between section-heading and cue-table is rejected
    const dupCue = structuredClone(doc)
    ;(dupCue.pages[0]!.blocks[1] as { payload: { audioCue: { cueId: string } } }).payload.audioCue.cueId = 'cue-h1'
    expect(ebookChapterDocumentSchema.safeParse(dupCue).success).toBe(false)

    // alt without assetId on dialogue line is rejected
    const orphanAlt = structuredClone(doc)
    ;(orphanAlt.pages[0]!.blocks[2] as { payload: { lines: Array<Record<string, unknown>> } }).payload.lines[1]!.alt = '그림 없음'
    expect(ebookChapterDocumentSchema.safeParse(orphanAlt).success).toBe(false)
  })

  it('renders audioCue on section-heading/cue-table and groups scene pictures until next picture with groupStart markers', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '16',
          pageKind: 'lesson',
          blocks: [
            {
              blockId: 'h1',
              kind: 'section-heading',
              payload: {
                title: '대화 듣기',
                level: 2,
                audioCue: { cueId: 'cue-h1', assetId: null, trackKey: 'track-001', label: 'Track 01' },
              },
            },
            {
              blockId: 't1',
              kind: 'cue-table',
              payload: {
                audioCue: { cueId: 'cue-t1', assetId: null, trackKey: 'track-002', label: 'Track 02' },
                headers: ['숫자'],
                rows: [{ lineId: 'r1', cells: ['하나'] }],
              },
            },
            {
              blockId: 'd1',
              kind: 'dialogue',
              payload: {
                speakers: [{ speakerId: 'a', name: '가' }],
                lines: [
                  { lineId: 'dl-1', speakerId: 'a', text: '첫 줄', assetId: 'img-a', alt: '장면 A' },
                  { lineId: 'dl-2', speakerId: 'a', text: '둘째 줄' },
                  { lineId: 'dl-3', speakerId: 'a', text: '셋째 줄', groupStart: true, assetId: 'img-b', alt: '장면 B' },
                ],
              },
            },
            {
              blockId: 'ex1',
              kind: 'example-box',
              appearance: 'warmup',
              payload: {
                lines: [
                  { lineId: 'ex-1', text: '아홉 시', assetId: 'img-c', alt: '시계' },
                  { lineId: 'ex-2', text: '열 시' },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={null} mode="reading" />)
    expect(container.querySelector('[data-block="h1"] [data-audio-status]')).not.toBeNull()
    expect(container.querySelector('[data-block="t1"] [data-audio-status]')).not.toBeNull()

    const dScenes = container.querySelectorAll('[data-block="d1"] [data-line-scene]')
    expect(dScenes.length).toBe(2)
    expect(dScenes[0]?.querySelector('img')?.getAttribute('alt')).toBe('장면 A')
    expect(dScenes[0]?.textContent).toContain('첫 줄')
    expect(dScenes[0]?.textContent).toContain('둘째 줄')
    expect(dScenes[1]?.getAttribute('data-group-start')).toBe('true')
    expect(dScenes[1]?.querySelector('img')?.getAttribute('alt')).toBe('장면 B')

    const exScenes = container.querySelectorAll('[data-block="ex1"] [data-line-scene]')
    expect(exScenes.length).toBe(1)
    expect(exScenes[0]?.querySelector('img')?.getAttribute('alt')).toBe('시계')
    expect(exScenes[0]?.textContent).toContain('아홉 시')
    expect(exScenes[0]?.textContent).toContain('열 시')
  })

  it('counts dialogue line assetId as required material media during grading', () => {
    const dialogueMaterial: EbookContentBlock = {
      blockId: 'mat-d',
      kind: 'dialogue',
      payload: {
        speakers: [{ speakerId: 'a', name: '가' }],
        lines: [{ lineId: 'ml-1', speakerId: 'a', text: '질문', assetId: 'img-mat-line', alt: '그림' }],
      },
    }
    const exercise: EbookExerciseBlock = {
      blockId: 'ex-q',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: {
        items: [
          {
            itemId: 'q1',
            materialBlockIds: ['mat-d'],
            options: [
              { optionId: 'o1', label: '① 가' },
              { optionId: 'o2', label: '② 나' },
            ],
            correctOptionIds: ['o1'],
          },
        ],
      },
    }
    const grade = gradeExerciseBlock(
      exercise,
      { q1: { kind: 'choice', optionIds: ['o1'] } },
      {
        availableMediaAssetIds: new Set<string>(),
        materialBlocksById: new Map([['mat-d', dialogueMaterial]]),
      },
    )
    expect(grade.items[0]?.status).toBe('unavailable_media')
  })
})
