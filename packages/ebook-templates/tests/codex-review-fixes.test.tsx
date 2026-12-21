import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  ebookChapterDocumentSchema,
  gradeExerciseBlock,
  pageMaterialBlockIds,
  type EbookBlock,
  type EbookChapterDocument,
  type EbookContentBlock,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { countWongojiChars } from '../src/volumes/topik/topik-2-recipe/kit/write-strategy.tsx'

afterEach(cleanup)

const BOOK = 'topik/topik-2-recipe'

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key) => key,
    controls: { Button: () => null, Input: () => null, Textarea: () => null },
    resolveMediaUrl: () => null,
    resolveAudioTrackUrl: () => 'https://example.test/track.mp3',
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: false,
    translations: {},
    ...overrides,
  }
}

describe('Codex adversarial review fixes (Important #1–#6 + Minors)', () => {
  it('IMPORTANT #2: grades missing materialBlockIds illustration as unavailable_media and renders materials in binary-compact choice', async () => {
    const materialBlock: EbookContentBlock = {
      blockId: 'mat-img',
      kind: 'illustration',
      payload: { assetId: 'asset-missing', alt: 'Missing illustration' },
    }
    const choiceBlock: Extract<EbookBlock, { kind: 'exercise-choice' }> = {
      blockId: 'ex-bin',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: {
        items: [
          {
            itemId: 'i1',
            prompt: '맞으면 O, 틀리면 X',
            materialBlockIds: ['mat-img'],
            options: [
              { optionId: 'o1', label: 'O' },
              { optionId: 'o2', label: 'X' },
            ],
            correctOptionIds: ['o1'],
          },
        ],
      },
    }

    const grade = gradeExerciseBlock(
      choiceBlock,
      { i1: { kind: 'choice', optionIds: ['o2'] } },
      {
        availableMediaAssetIds: new Set(['other-asset']),
        materialBlocksById: new Map([[materialBlock.blockId, materialBlock]]),
      },
    )
    expect(grade.gradableCount).toBe(0)
    expect(grade.unavailableMediaCount).toBe(1)
    expect(grade.items).toEqual([{ itemId: 'i1', status: 'unavailable_media' }])

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '1',
          side: 'right',
          pageKind: 'exercise-page',
          blocks: [materialBlock, choiceBlock],
        },
      ],
    }
    const volume = await loadVolumeDefinition(BOOK)
    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />,
    )
    expect(container.querySelector('[data-choice-layout="binary-compact"] [data-item-materials] [data-block="mat-img"]')).not.toBeNull()
  })

  it('IMPORTANT #3: reports unavailableMediaCount for empty exercise-write parts when exercise-set stem media is missing', () => {
    const setBlock: Extract<EbookBlock, { kind: 'exercise-set' }> = {
      blockId: 'set-1',
      kind: 'exercise-set',
      exerciseVersion: 1,
      payload: {
        assetId: 'missing-stem-img',
        alt: 'Stem picture',
        parts: [
          {
            partId: 'p1',
            kind: 'exercise-write',
            payload: {
              items: [
                { itemId: 'w1', prompt: '1' },
                { itemId: 'w2', prompt: '2' },
              ],
            },
          },
        ],
      },
    }

    const grade = gradeExerciseBlock(setBlock, {}, { availableMediaAssetIds: new Set() })
    expect(grade.unavailableMediaCount).toBe(2)
    expect(grade.items).toEqual([
      { itemId: 'w1', status: 'unavailable_media' },
      { itemId: 'w2', status: 'unavailable_media' },
    ])
  })

  it('IMPORTANT #4: does not nest focusable region inside button and binds aria-describedby to chartId in examPaperQuestionStrategy', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-c',
          pageOrder: 1,
          pageLabel: '131',
          side: 'right',
          pageKind: 'exercise-page',
          blocks: [
            {
              blockId: 'q-chart',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'i1',
                    sourceLabel: '1',
                    options: [
                      {
                        optionId: 'o1',
                        label: '①',
                        chart: {
                          chartType: 'bar',
                          title: 'A',
                          categories: [{ categoryId: 'c1', label: 'X' }],
                          series: [{ seriesId: 's1', label: 'S', values: [10] }],
                        },
                      },
                    ],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    const card = container.querySelector('[data-chart-option]')!
    const button = card.querySelector('button')!
    expect(button.querySelector('[tabindex="0"]')).toBeNull()
    expect(button.querySelector('[role="region"]')).toBeNull()
    const describedBy = button.getAttribute('aria-describedby')
    expect(describedBy).toBeTruthy()
    expect(card.querySelector(`#${CSS.escape(describedBy!)}`)).not.toBeNull()
  })

  it('IMPORTANT #5: tracks aside heading continuation per note title (same-row duplicate, warning before 해설, different title)', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-aside',
          pageOrder: 1,
          pageLabel: '130',
          side: 'left',
          pageKind: 'exercise-page',
          blocks: [
            { blockId: 'q1', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'l1', text: 'Q1' }] } },
            { blockId: 'w1', kind: 'page-note', region: 'right-col', payload: { tone: 'warning', body: '주의!' } },
            { blockId: 'n1', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: '정답은 ①번' } },
            { blockId: 'n2', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: '정답은 ②번' } },
            { blockId: 'q2', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'l2', text: 'Q2' }] } },
            { blockId: 'n3', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: '정답은 ③번' } },
            { blockId: 'n4', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '팁', body: '다른 제목' } },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    expect(container.querySelector('[data-block="n1"] .tr-haeseol-pill')?.textContent).toBe('해설')
    expect(container.querySelector('[data-block="n2"] .tr-haeseol-pill')).toBeNull()
    expect(container.querySelector('[data-block="n3"] .tr-haeseol-pill')).toBeNull()
    expect(container.querySelector('[data-block="n4"] .tr-haeseol-pill')?.textContent).toBe('팁')
    const asideCols = [...container.querySelectorAll('[data-region-aside]')]
    expect(asideCols[0]?.getAttribute('data-aside-bridge-next')).toBe('true')
    expect(asideCols[0]?.className).toContain('sm:after:top-full')
    expect(asideCols[1]?.getAttribute('data-aside-bridge-next')).toBeNull()
    expect(container.querySelector('.tr-haeseol-continued')).toBeNull()
  })

  it('IMPORTANT #6: renders subtitle on level-3 ExamPill even when showTranslation is off', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-pill',
          pageOrder: 1,
          pageLabel: '139',
          side: 'right',
          pageKind: 'exercise-page',
          blocks: [
            {
              blockId: 'h-pill',
              kind: 'section-heading',
              payload: { level: 3, badge: '3급', title: '실전모의고사', subtitle: '30분' },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost({ showTranslation: false })} volume={volume} mode="crafted" />)
    expect(container.querySelector('[data-block="h-pill"]')?.textContent).toContain('30분')
  })

  it('MINORS: grapheme count in wongoji, numeric-only score tag in BlockPrompt, and non-numeric audio cue icon', async () => {
    expect(countWongojiChars('👨‍👩‍👧‍👦가')).toBe(2)

    const volume = await loadVolumeDefinition(BOOK)
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-min',
          pageOrder: 1,
          pageLabel: '132',
          side: 'left',
          pageKind: 'exercise-page',
          blocks: [
            {
              blockId: 'q-min',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '글쓴이의 (관점)을 고르십시오.',
                audioCue: { cueId: 'cue-nonum', label: 'AUDIO', trackKey: 'intro' },
                items: [
                  {
                    itemId: 'i1',
                    options: [{ optionId: 'o1', label: '① 보기' }],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    const promptEl = container.querySelector('[data-tr-block-prompt]')!
    expect(promptEl.querySelector('.eb-muted-ink.font-normal')).toBeNull()
    const audioBtn = container.querySelector('button[data-tr-audio="headphone"]')!
    expect(audioBtn.textContent?.trim()).toBe('')
    const choiceBtn = container.querySelector('button.tr-exam-choice')!
    expect(choiceBtn.className).toContain('-ml-2.5')
    expect(choiceBtn.className).toContain('px-2.5')
  })

  it('ROUND 2: collects materialBlockIds from exercise-choice groups and exercise-set parts and grades missing media as unavailable_media', async () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-grp',
          pageOrder: 1,
          pageLabel: '128',
          side: 'left',
          pageKind: 'exercise-page',
          blocks: [
            { blockId: 'mat-grp', kind: 'illustration', payload: { assetId: 'missing-grp', alt: 'Group pic' } },
            { blockId: 'mat-set', kind: 'illustration', payload: { assetId: 'missing-set', alt: 'Set pic' } },
            {
              blockId: 'ex-grp',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                groups: [
                  {
                    groupId: 'g1',
                    prompt: 'Group 1',
                    items: [
                      {
                        itemId: 'gi1',
                        materialBlockIds: ['mat-grp'],
                        options: [
                          { optionId: 'o1', label: '①' },
                          { optionId: 'o2', label: '②' },
                        ],
                        correctOptionIds: ['o1'],
                      },
                    ],
                  },
                  {
                    groupId: 'g2',
                    prompt: 'Group 2',
                    items: [
                      {
                        itemId: 'gi2',
                        options: [
                          { optionId: 'o3', label: '①' },
                          { optionId: 'o4', label: '②' },
                        ],
                        correctOptionIds: ['o3'],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'ex-set',
              kind: 'exercise-set',
              exerciseVersion: 1,
              payload: {
                parts: [
                  {
                    partId: 'sp1',
                    kind: 'exercise-choice',
                    payload: {
                      items: [
                        {
                          itemId: 'si1',
                          materialBlockIds: ['mat-set'],
                          options: [
                            { optionId: 's1', label: '①' },
                            { optionId: 's2', label: '②' },
                          ],
                          correctOptionIds: ['s1'],
                        },
                      ],
                    },
                  },
                  {
                    partId: 'sp2',
                    kind: 'exercise-write',
                    payload: {
                      items: [{ itemId: 'sw1', prompt: 'Write' }],
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const parsed = ebookChapterDocumentSchema.safeParse(doc)
    expect(parsed.success, JSON.stringify(parsed.error?.issues)).toBe(true)
    const ids = pageMaterialBlockIds(doc.pages[0]!)
    expect(ids.has('mat-grp')).toBe(true)
    expect(ids.has('mat-set')).toBe(true)

    const volume = await loadVolumeDefinition(BOOK)
    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          answers: {
            'ex-grp:gi1': { value: { kind: 'choice', optionIds: ['o2'] }, exerciseVersion: 1, checked: true },
            'ex-set:si1': { value: { kind: 'choice', optionIds: ['s2'] }, exerciseVersion: 1, checked: true },
          },
        })}
        volume={volume}
        mode="crafted"
        availableMediaAssetIds={new Set(['other'])}
      />,
    )
    expect(container.querySelector('[data-block="ex-grp"] [data-item-materials] [data-block="mat-grp"]')).not.toBeNull()
    expect(container.querySelector('[data-block="ex-set"] [data-item-materials] [data-block="mat-set"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-block="mat-grp"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-block="mat-set"]')).toHaveLength(1)
    expect(container.querySelector('[data-block="ex-grp"] [data-grade-badge="unavailable_media"]')).not.toBeNull()
    expect(container.querySelector('[data-block="ex-set"] [data-grade-badge="unavailable_media"]')).not.toBeNull()
  })

  it('ROUND 2: resets activeAsideTitle when an untitled info source note sits between two 해설 notes', async () => {
    const volume = await loadVolumeDefinition(BOOK)
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: BOOK,
      direction: 'ltr',
      pages: [
        {
          pageId: 'p-src',
          pageOrder: 1,
          pageLabel: '130',
          side: 'left',
          pageKind: 'exercise-page',
          blocks: [
            { blockId: 'q1', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'l1', text: 'Q1' }] } },
            { blockId: 'n1', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: '정답은 ①번' } },
            { blockId: 'src', kind: 'page-note', region: 'right-col', payload: { tone: 'info', body: 'TOPIK Ⅱ 〈52회〉' } },
            { blockId: 'q2', kind: 'reading-passage', payload: { paragraphs: [{ lineId: 'l2', text: 'Q2' }] } },
            { blockId: 'n2', kind: 'page-note', region: 'right-col', payload: { tone: 'info', title: '해설', body: '정답은 ②번' } },
          ],
        },
      ],
    }

    const { container } = render(<EbookChapterRenderer document={doc} host={makeHost()} volume={volume} mode="crafted" />)
    expect(container.querySelector('[data-block="n1"] .tr-haeseol-pill')?.textContent).toBe('해설')
    expect(container.querySelector('[data-block="n2"] .tr-haeseol-pill')?.textContent).toBe('해설')
  })
})
