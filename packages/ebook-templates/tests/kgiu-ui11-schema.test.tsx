import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import {
  collectPracticeExerciseItems,
  diffExerciseSemantics,
  ebookChapterDocumentSchema,
  extractGradableItems,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-u11-schema', chapterId: 'ch-u11-schema', revisionId: 'rev-u11-schema' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button', dataAction }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel} data-action={dataAction}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, disabled, ariaLabel, placeholder }) => (
        <input value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-label={ariaLabel} placeholder={placeholder} />
      ),
      Textarea: ({ value, onChange, disabled, ariaLabel, placeholder }) => (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} aria-label={ariaLabel} placeholder={placeholder} />
      ),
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

describe('UI-11 schema contracts: K50, K51, K52, match wordBank/labelHidden, labeled-diagram zoomable', () => {
  it('K50: accepts sample-only exercise-fill only when followed by continuedPrompt exercise-fill, hides Check button and excludes from progress', async () => {
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    expect(advVol).not.toBeNull()
    const validDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p18',
          pageOrder: 1,
          pageLabel: '18',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'fill-p18',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '다음 [보기]에서 골라 문장을 완성하십시오.',
                wordBank: ['가다', '오다'],
                items: [
                  {
                    itemId: 'q1',
                    sourceLabel: '(1)',
                    segments: [
                      { kind: 'text', text: '학교에 ' },
                      { kind: 'blank', blankId: 'b1', acceptedAnswers: ['가요'], given: true },
                      { kind: 'text', text: '.' },
                    ],
                  },
                ],
              },
            },
          ],
        },
        {
          pageId: 'p19',
          pageOrder: 2,
          pageLabel: '19',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'note-mid',
              kind: 'page-note',
              payload: { tone: 'info', body: '중간 안내' },
            },
            {
              blockId: 'fill-p19',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '다음 [보기]에서 골라 문장을 완성하십시오.',
                continuedPrompt: true,
                items: [
                  {
                    itemId: 'q2',
                    sourceLabel: '(2)',
                    segments: [
                      { kind: 'text', text: '집에 ' },
                      { kind: 'blank', blankId: 'b2', acceptedAnswers: ['와요'] },
                      { kind: 'text', text: '.' },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(validDoc).success).toBe(true)

    const sampleBlock = validDoc.pages[0]!.blocks[0]!
    expect(sampleBlock.kind).toBe('exercise-fill')
    if (sampleBlock.kind === 'exercise-fill') {
      expect(extractGradableItems(sampleBlock)).toHaveLength(0)
    }
    const practiceItems = collectPracticeExerciseItems(validDoc)
    expect(practiceItems.map((i) => `${i.blockId}:${i.itemId}`)).toEqual(['fill-p19:b2'])

    const { container } = render(
      <EbookChapterRenderer
        document={validDoc}
        volume={advVol!}
        host={makeHost()}
        progressiveMount={false}
      />,
    )
    const p18Block = container.querySelector('[data-block="fill-p18"]')
    const p19Block = container.querySelector('[data-block="fill-p19"]')
    expect(p18Block).not.toBeNull()
    expect(p19Block).not.toBeNull()
    expect(p18Block?.querySelector('button[data-action="check"]')).toBeNull()
    expect(p19Block?.querySelector('button[data-action="check"]')).not.toBeNull()

    const missingContinued = structuredClone(validDoc)
    ;(missingContinued.pages[1]!.blocks[1] as { payload: { continuedPrompt?: boolean } }).payload.continuedPrompt = false
    expect(ebookChapterDocumentSchema.safeParse(missingContinued).success).toBe(false)

    const standaloneSample = structuredClone(validDoc)
    standaloneSample.pages = [standaloneSample.pages[0]!]
    expect(ebookChapterDocumentSchema.safeParse(standaloneSample).success).toBe(false)

    const wrongNextKind = structuredClone(validDoc)
    wrongNextKind.pages[1]!.blocks[1] = {
      blockId: 'ch-p19',
      kind: 'exercise-choice',
      exerciseVersion: 1,
      payload: {
        continuedPrompt: true,
        items: [
          {
            itemId: 'cq1',
            prompt: '고르세요',
            options: [
              { optionId: 'co1', label: '① 가' },
              { optionId: 'co2', label: '② 나' },
            ],
            correctOptionIds: ['co1'],
          },
        ],
      },
    }
    expect(ebookChapterDocumentSchema.safeParse(wrongNextKind).success).toBe(false)

    const contextOnly = structuredClone(validDoc)
    ;(contextOnly.pages[0]!.blocks[0] as { payload: { items: unknown[] } }).payload.items = [
      { itemId: 'ctx1', isContext: true, segments: [{ kind: 'text', text: '머리글' }] },
    ]
    expect(ebookChapterDocumentSchema.safeParse(contextOnly).success).toBe(false)
  })

  it('K51 & K52 & labeled-diagram zoomable: validates exercise-fill columns (2|3), frame.column (3), and diagram zoomable', () => {
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '269',
          pageKind: 'grammar',
          blocks: [
            {
              blockId: 'cmp-h1',
              kind: 'section-heading',
              appearance: 'column',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 1 },
              payload: { title: 'A' },
            },
            {
              blockId: 'cmp-h2',
              kind: 'section-heading',
              appearance: 'column',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 2 },
              payload: { title: 'B' },
            },
            {
              blockId: 'cmp-h3',
              kind: 'section-heading',
              appearance: 'column',
              frame: { frameId: 'f-cmp', kind: 'compare', column: 3 },
              payload: { title: 'C' },
            },
            {
              blockId: 'fill-cols',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'example-first',
              payload: {
                columns: 2,
                items: [
                  {
                    itemId: 'fi1',
                    segments: [{ kind: 'blank', blankId: 'fb1', acceptedAnswers: ['네'] }],
                  },
                ],
              },
            },
            {
              blockId: 'diag-zoom',
              kind: 'labeled-diagram',
              appearance: 'numbers',
              payload: {
                assetId: 'img-scene',
                alt: '교실 그림',
                zoomable: true,
                hotspots: [{ itemId: 'hs1', label: '책상', marker: '1', x: 20, y: 30 }],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)

    const badCol = structuredClone(doc)
    ;(badCol.pages[0]!.blocks[2]!.frame as { column: number }).column = 4
    expect(ebookChapterDocumentSchema.safeParse(badCol).success).toBe(false)

    const badFillCols = structuredClone(doc)
    ;(badFillCols.pages[0]!.blocks[3] as { payload: { columns: number } }).payload.columns = 4
    expect(ebookChapterDocumentSchema.safeParse(badFillCols).success).toBe(false)

    const badZoom = structuredClone(doc)
    ;(badZoom.pages[0]!.blocks[4] as { payload: { zoomable: unknown } }).payload.zoomable = 'yes'
    expect(ebookChapterDocumentSchema.safeParse(badZoom).success).toBe(false)
  })

  it('CC 55 / SC 254: exercise-match supports wordBank and rightOptions[].labelHidden (sr-only), tracked by diffExerciseSemantics', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    expect(begVol).not.toBeNull()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p254',
          pageOrder: 1,
          pageLabel: '254',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'match-1',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                prompt: '알맞게 연결하세요.',
                wordBank: ['기쁘다', '슬프다'],
                leftItems: [
                  { itemId: 'ml1', label: '왼쪽 그림 1', labelHidden: true, assetId: 'img-l1', alt: '웃는 사람' },
                  { itemId: 'ml2', label: '왼쪽 그림 2', labelHidden: true, assetId: 'img-l2', alt: '우는 사람' },
                ],
                rightOptions: [
                  { optionId: 'mr1', label: '오른쪽 그림 1', labelHidden: true, assetId: 'img-r1', alt: '선물' },
                  { optionId: 'mr2', label: '오른쪽 그림 2', labelHidden: true, assetId: 'img-r2', alt: '비' },
                ],
                pairs: [
                  { itemId: 'ml1', optionId: 'mr1' },
                  { itemId: 'ml2', optionId: 'mr2' },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)

    const badRightHidden = structuredClone(doc)
    delete (badRightHidden.pages[0]!.blocks[0] as { payload: { rightOptions: Array<{ assetId?: string }> } }).payload.rightOptions[0]!.assetId
    expect(ebookChapterDocumentSchema.safeParse(badRightHidden).success).toBe(false)

    const mutatedBank = structuredClone(doc)
    ;(mutatedBank.pages[0]!.blocks[0] as { payload: { wordBank: string[] } }).payload.wordBank = ['기쁘다', '화나다']
    const violations = diffExerciseSemantics(doc, mutatedBank)
    expect(violations.some((v) => v.reason === 'options_changed')).toBe(true)

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        volume={begVol!}
        host={makeHost()}
        progressiveMount={false}
      />,
    )
    const matchBlock = container.querySelector('[data-block="match-1"]')
    expect(matchBlock).not.toBeNull()
    expect(matchBlock?.textContent).toContain('기쁘다')
    expect(matchBlock?.textContent).toContain('슬프다')
    const rightNode = matchBlock?.querySelector('[data-match-right="mr1"]')
    const rightHiddenLabel = rightNode?.querySelector('.sr-only')
    expect(rightHiddenLabel?.textContent).toContain('오른쪽 그림 1')
  })

  it('K53: example-box lines[].bullet=false suppresses bullet explicitly without guessing from (○)/(×)', async () => {
    const begVol = await loadVolumeDefinition('korean-grammar-in-use/beginner')
    expect(begVol).not.toBeNull()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/beginner',
      pages: [
        {
          pageId: 'p69',
          pageOrder: 1,
          pageLabel: '69',
          pageKind: 'grammar',
          blocks: [
            {
              blockId: 'ex-k53',
              kind: 'example-box',
              payload: {
                lines: [
                  { lineId: 'l1', text: '학교에 가요. (○)' },
                  { lineId: 'l2', text: '학교를 가요. (×)' },
                  { lineId: 'l3', text: '명시적 숨김 (×)', bullet: false },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)

    const badBullet = structuredClone(doc)
    ;(badBullet.pages[0]!.blocks[0] as { payload: { lines: Array<{ bullet?: unknown }> } }).payload.lines[0]!.bullet = 'no'
    expect(ebookChapterDocumentSchema.safeParse(badBullet).success).toBe(false)

    const { container } = render(
      <EbookChapterRenderer document={doc} volume={begVol!} host={makeHost()} progressiveMount={false} />,
    )
    const lines = [...container.querySelectorAll('[data-block="ex-k53"] .eb-example-line')]
    expect(lines).toHaveLength(3)
    expect(lines[0]?.getAttribute('data-line-bullet')).toBeNull()
    expect(lines[1]?.getAttribute('data-line-bullet')).toBeNull()
    expect(lines[2]?.getAttribute('data-line-bullet')).toBe('none')
  })

  it('K54, K55, K56: validates groups[].materialBlockIds (with ownership/duplicate/unavailable_media/bilingual), promptPlacement inline, and labelPlacement target strict __...__ check', async () => {
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    expect(advVol).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p83',
          pageOrder: 1,
          pageLabel: '83',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'gal-g1',
              kind: 'illustration-gallery',
              appearance: 'grid-3',
              frame: { frameId: 'f-83', kind: 'exercise' },
              payload: {
                items: [{ itemId: 'gi1', assetId: 'img-g1', alt: '장면 1' }],
              },
            },
            {
              blockId: 'gal-g2',
              kind: 'illustration-gallery',
              appearance: 'grid-3',
              frame: { frameId: 'f-83', kind: 'exercise' },
              payload: {
                items: [{ itemId: 'gi2', assetId: 'img-g2', alt: '장면 2' }],
              },
            },
            {
              blockId: 'fill-83',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'picture-left',
              frame: { frameId: 'f-83', kind: 'exercise' },
              payload: {
                prompt: '다음 그림을 보고 문장을 완성하십시오.',
                groups: [
                  {
                    groupId: 'g1',
                    assetId: 'img-p1',
                    alt: '아내',
                    materialBlockIds: ['gal-g1'],
                    items: [
                      {
                        itemId: 'q1',
                        sourceLabel: '(1)',
                        segments: [
                          { kind: 'text', text: '남편은 ' },
                          { kind: 'blank', blankId: 'b1', acceptedAnswers: ['요리를 도와준답시고'] },
                        ],
                      },
                    ],
                  },
                  {
                    groupId: 'g2',
                    assetId: 'img-p2',
                    alt: '남편',
                    materialBlockIds: ['gal-g2'],
                    items: [
                      {
                        itemId: 'q2',
                        sourceLabel: '(4)',
                        segments: [
                          { kind: 'text', text: '아내는 ' },
                          { kind: 'blank', blankId: 'b2', acceptedAnswers: ['옷을 싸게 산답시고'] },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'fill-123',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '문장을 완성하십시오.',
                promptPlacement: 'inline',
                items: [
                  {
                    itemId: 'q123',
                    sourceLabel: '(1)',
                    prompt: '독서광',
                    segments: [
                      { kind: 'blank', blankId: 'b123', acceptedAnswers: ['책 한 권을 다 읽기가 무섭게'] },
                      { kind: 'text', text: ' 또 다른 책을 읽는다.' },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'fill-56',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              appearance: 'passage-box',
              payload: {
                prompt: '서술체로 바꾸세요.',
                items: [
                  {
                    itemId: 'q56',
                    segments: [
                      { kind: 'text', text: '한국에서 음력 1월 1일은 __설날입니다__ → ' },
                      { kind: 'blank', blankId: 'b56-1', label: '①', labelPlacement: 'target', acceptedAnswers: ['설날이다'], given: true },
                      { kind: 'text', text: '. 모두 한 자리에 __모입니다__ → ' },
                      { kind: 'blank', blankId: 'b56-2', label: '②', labelPlacement: 'target', acceptedAnswers: ['모인다'] },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    expect(ebookChapterDocumentSchema.safeParse(doc).success).toBe(true)

    // K54: duplicate materialBlockId across two groups rejected
    const dupGroupMat = structuredClone(doc)
    ;(dupGroupMat.pages[0]!.blocks[2] as { payload: { groups: Array<{ materialBlockIds: string[] }> } }).payload.groups[1]!.materialBlockIds = ['gal-g1']
    expect(ebookChapterDocumentSchema.safeParse(dupGroupMat).success).toBe(false)

    // K54: duplicate materialBlockId between block and group rejected
    const dupBlockGroupMat = structuredClone(doc)
    ;(dupBlockGroupMat.pages[0]!.blocks[2] as { payload: { materialBlockIds?: string[] } }).payload.materialBlockIds = ['gal-g1']
    expect(ebookChapterDocumentSchema.safeParse(dupBlockGroupMat).success).toBe(false)

    // K54: cross-frame group material rejected
    const crossFrameMat = structuredClone(doc)
    delete crossFrameMat.pages[0]!.blocks[0]!.frame
    expect(ebookChapterDocumentSchema.safeParse(crossFrameMat).success).toBe(false)

    // K55: invalid promptPlacement rejected
    const badPromptPlacement = structuredClone(doc)
    ;(badPromptPlacement.pages[0]!.blocks[3] as { payload: { promptPlacement: unknown } }).payload.promptPlacement = 'side'
    expect(ebookChapterDocumentSchema.safeParse(badPromptPlacement).success).toBe(false)

    // K56: target without __...__ in preceding text rejected
    const missingUnderline = structuredClone(doc)
    ;(missingUnderline.pages[0]!.blocks[4] as { payload: { items: Array<{ segments: Array<{ text?: string }> }> } }).payload.items[0]!.segments[0]!.text =
      '한국에서 음력 1월 1일은 설날입니다 → '
    expect(ebookChapterDocumentSchema.safeParse(missingUnderline).success).toBe(false)

    // K56: target on first segment (no preceding text) rejected
    const noPrecedingSeg = structuredClone(doc)
    ;(noPrecedingSeg.pages[0]!.blocks[4] as { payload: { items: Array<{ segments: unknown[] }> } }).payload.items[0]!.segments = [
      { kind: 'blank', blankId: 'b56-x', label: '①', labelPlacement: 'target', acceptedAnswers: ['설날이다'] },
    ]
    expect(ebookChapterDocumentSchema.safeParse(noPrecedingSeg).success).toBe(false)

    // K56: target without label rejected
    const missingLabel = structuredClone(doc)
    delete (missingLabel.pages[0]!.blocks[4] as { payload: { items: Array<{ segments: Array<{ label?: string }> }> } }).payload.items[0]!.segments[3]!.label
    expect(ebookChapterDocumentSchema.safeParse(missingLabel).success).toBe(false)

    // K54 render: each group material renders ONCE, inside its own group, missing group media yields unavailable_media, and source-only mode works
    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        volume={advVol!}
        host={makeHost({
          showTranslation: false,
          translations: { 'prompt:fill-83': 'Look at the pictures.' },
        })}
        availableMediaAssetIds={new Set(['img-p1', 'img-p2', 'img-g1'])}
        progressiveMount={false}
      />,
    )
    expect(container.querySelectorAll('[data-block="gal-g1"]')).toHaveLength(1)
    expect(container.querySelectorAll('[data-block="gal-g2"]')).toHaveLength(1)
    expect(container.querySelector('[data-item-group="g1"] [data-group-materials="g1"] [data-block="gal-g1"]')).not.toBeNull()
    expect(container.querySelector('[data-item-group="g2"] [data-group-materials="g2"] [data-block="gal-g2"]')).not.toBeNull()
    expect(container.querySelector('[data-item-group="g1"] [data-grade-status="unavailable_media"]')).toBeNull()
    expect(container.querySelector('[data-item-group="g2"] [data-grade-status="unavailable_media"]')).not.toBeNull()
    expect(container.textContent).not.toContain('Look at the pictures.')

    // K55 render: the item prompt sits in the same row as the number and the blank, never above it
    const inlineRow = container.querySelector('[data-block="fill-123"] [data-inline-prompt-grid] > [data-has-inline-prompt="true"]')
    expect(inlineRow).not.toBeNull()
    const lead = inlineRow!.querySelector('[data-inline-item-prompt]')
    expect(lead?.textContent).toBe('독서광')
    expect(lead!.compareDocumentPosition(inlineRow!.querySelector('input')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(container.querySelector('[data-block="fill-123"] [data-kgiu-item-headline]')).toBeNull()

    // K56 render: the label is glued right before the last underlined span, outside the underline, and is not repeated at the blank
    const passage = container.querySelector('[data-block="fill-56"]')!
    const markers = [...passage.querySelectorAll('[data-segment-label]')]
    expect(markers.map((m) => m.getAttribute('data-segment-label'))).toEqual(['target', 'target'])
    expect(markers.map((m) => m.textContent)).toEqual(['①', '②'])
    for (const m of markers) {
      expect(m.closest('u')).toBeNull()
      expect(m.closest('.whitespace-nowrap')).not.toBeNull()
    }
    expect(passage.textContent!.match(/[①②]/g)).toHaveLength(2)
    expect(passage.querySelector('input')!.getAttribute('aria-label')).toContain('②')
  })

  it('K56: with several underlined spans in one text the label goes before the last one; without a prompt an inline exercise keeps its normal rows', async () => {
    const advVol = await loadVolumeDefinition('korean-grammar-in-use/advanced')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'korean-grammar-in-use/advanced',
      pages: [
        {
          pageId: 'p1',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'fill-two',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '바꾸세요.',
                promptPlacement: 'inline',
                items: [
                  {
                    itemId: 'q1',
                    sourceLabel: '(1)',
                    segments: [
                      { kind: 'text', text: '__첫째__ 말과 __둘째__ 말 → ' },
                      { kind: 'blank', blankId: 'b1', label: '①', labelPlacement: 'target', acceptedAnswers: ['답'] },
                    ],
                  },
                ],
              },
            },
          ],
        },
      ],
    }
    const { container } = render(<EbookChapterRenderer document={doc} volume={advVol!} host={makeHost({})} progressiveMount={false} />)
    expect(container.querySelector('[data-block="fill-two"] .eb-f-text')!.textContent).toMatch(/^첫째 말과 ①\u2060?둘째 말 → /)
    expect(container.querySelector('[data-has-inline-prompt]')).toBeNull()
  })
})
