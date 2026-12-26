import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  SEJONG_1_PROBE_DOCUMENT,
  SEJONG_1_PROBE_TRANSLATIONS_VI,
  SEJONG_1_REVIEW_PROBE_DOCUMENT,
} from '../fixtures/sejong-1-probe.ts'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import {
  ebookChapterDocumentSchema,
  gradeExerciseBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import {
  SEJONG_APPEARANCES,
  SEJONG_FRAME_KINDS,
  SEJONG_PAGE_KINDS,
} from '../src/series/sejong/model/tokens.ts'
import { getVolumeManifest, listRegisteredVolumes, loadVolumeDefinition } from '../src/volumes/registry.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'sejong-1', chapterId: 'probe-1', revisionId: 'rev-1' },
    sourceLang: 'ko',
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel }) => (
        <button type="button" onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel }) => (
        <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />
      ),
      Textarea: ({ value, onChange, ariaLabel }) => (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} />
      ),
    },
    resolveMediaUrl: () => null,
    resolveAudioTrackUrl: () => 'https://example.test/probe-track-01.mp3',
    answers: {},
    onAnswerChange: vi.fn(),
    onCheckBlock: vi.fn(),
    onRequestResetBlock: vi.fn(),
    savedVocabKeys: new Set(['sjp-v1']),
    onOpenVocab: vi.fn(),
    onPlayAudio: vi.fn(),
    audioState: { activeCueId: null, status: 'idle' },
    showTranslation: true,
    translationLang: 'vi',
    translations: SEJONG_1_PROBE_TRANSLATIONS_VI,
    ...overrides,
  }
}

describe('Sejong series kit and volume sejong/1', () => {
  it('registers sejong/1 lazily after KGIU advanced with the locked strategies and frozen kit contract', async () => {
    const keys = listRegisteredVolumes().map((m) => m.templateKey)
    expect(keys.at(-1)).toBe('sejong/1')
    expect(keys.at(-2)).toBe('korean-grammar-in-use/advanced')
    expect(getVolumeManifest('sejong/1')?.modes).toEqual(['crafted', 'reading'])

    const volume = await loadVolumeDefinition('sejong/1')
    expect(volume).not.toBeNull()
    expect(Object.isFrozen(volume!.kit)).toBe(true)
    expect(Object.keys(volume!.kit).sort()).toEqual(['coreKit', 'optionalCapabilities', 'strategies'])
    expect(Object.keys(volume!.kit.coreKit).sort()).toEqual([
      'AnswerLine',
      'ChapterHeader',
      'DialogueItem',
      'ExampleFrame',
      'IllustrationFrame',
      'ItemNumber',
      'NoteCallout',
      'PageFrame',
      'SectionHeading',
      'VocabChip',
    ])
    expect(volume!.kit.strategies.pageLayout.id).toBe('stacked')
    expect(volume!.kit.strategies.chart.id).toBe('screen')
    expect(volume!.kit.strategies.question.id).toBe('sejong-question')
    expect(volume!.kit.strategies.exerciseBehavior.id).toBe('lock-on-check')
    expect(volume!.kit.strategies.writeSurface.id).toBe('notebook')
    expect(volume!.kit.strategies.audioTrigger.id).toBe('capsule')
    expect(volume!.kit.strategies.translations).toEqual({
      id: 'sejong-translations',
      titles: 'below',
      fillSentences: 'without-answer',
      repeated: 'hide',
    })
    expect(volume!.kit.strategies.text).toBeUndefined()
    expect(volume!.kit.strategies.wideTables).toBeUndefined()
    expect(volume!.kit.strategies.itemPictures).toEqual({ id: 'sejong-item-pictures', size: 'readable' })
  })

  it('validates probe documents and renders crafted, reading, and null fallback modes cleanly', async () => {
    expect(ebookChapterDocumentSchema.safeParse(SEJONG_1_PROBE_DOCUMENT).success).toBe(true)
    expect(ebookChapterDocumentSchema.safeParse(SEJONG_1_REVIEW_PROBE_DOCUMENT).success).toBe(true)

    const volume = await loadVolumeDefinition('sejong/1')
    const host = makeHost()

    const crafted = render(
      <EbookChapterRenderer document={SEJONG_1_PROBE_DOCUMENT} host={host} volume={volume} mode="crafted" />,
    )
    const craftedRoot = crafted.container.querySelector('[data-ebook-root]')!
    expect(craftedRoot.getAttribute('data-book')).toBe('sejong/1')
    const sjPages = [...crafted.container.querySelectorAll('[data-sj-page]')].map((el) => el.getAttribute('data-sj-page'))
    expect(sjPages).toEqual(SEJONG_1_PROBE_DOCUMENT.pages.map((p) => p.pageKind))
    cleanup()

    const reading = render(
      <EbookChapterRenderer document={SEJONG_1_PROBE_DOCUMENT} host={host} volume={volume} mode="reading" />,
    )
    expect(reading.container.querySelector('[data-sj-page]')).toBeNull()
    expect(reading.container.querySelectorAll('[data-page-kind]')).toHaveLength(SEJONG_1_PROBE_DOCUMENT.pages.length)
    cleanup()

    const fallback = render(
      <EbookChapterRenderer document={SEJONG_1_PROBE_DOCUMENT} host={host} volume={null} mode="crafted" />,
    )
    expect(fallback.container.querySelector('[data-ebook-root]')?.getAttribute('data-ebook-mode')).toBe('reading')
    expect(fallback.container.querySelector('[data-sj-page]')).toBeNull()
    expect(fallback.container.querySelectorAll('[data-page-kind]')).toHaveLength(SEJONG_1_PROBE_DOCUMENT.pages.length)
  })

  it('renders every known pageKind, appearance, frame kind, and unknown variants without throwing', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        ...SEJONG_PAGE_KINDS.map((pageKind, idx) => ({
          pageId: `pk-${String(idx)}`,
          pageOrder: idx + 1,
          pageLabel: String(idx + 1),
          pageKind,
          blocks: [
            {
              blockId: `pk-h-${String(idx)}`,
              kind: 'section-heading' as const,
              payload: { title: `제목 ${String(idx)}`, level: 2 as const },
            },
          ],
        })),
        {
          pageId: 'pk-unknown',
          pageOrder: SEJONG_PAGE_KINDS.length + 1,
          pageLabel: '99',
          pageKind: 'sj-unrecognized-page',
          blocks: [
            ...SEJONG_APPEARANCES.map((app, idx) => ({
              blockId: `app-h-${String(idx)}`,
              kind: 'section-heading' as const,
              appearance: app,
              payload: { title: `표제 ${String(idx)}`, level: (app === 'sj-review-title' ? 1 : 3) as 1 | 3 },
            })),
            ...SEJONG_APPEARANCES.map((app, idx) => ({
              blockId: `app-n-${String(idx)}`,
              kind: 'page-note' as const,
              appearance: app,
              payload: { tone: 'info' as const, title: `안내 ${String(idx)}`, body: `내용 ${String(idx)}` },
            })),
            ...SEJONG_APPEARANCES.map((app, idx) => ({
              blockId: `app-e-${String(idx)}`,
              kind: 'example-box' as const,
              appearance: app,
              payload: { label: `보기 ${String(idx)}`, lines: [{ lineId: `el-${String(idx)}`, text: `예문 ${String(idx)}` }] },
            })),
            ...SEJONG_FRAME_KINDS.map((kind, idx) => ({
              blockId: `fr-${String(idx)}`,
              kind: 'page-note' as const,
              frame: { frameId: `frame-${String(idx)}`, kind, label: `틀 ${String(idx)}` },
              payload: { tone: 'info' as const, body: `틀 내용 ${String(idx)}` },
            })),
            {
              blockId: 'unknown-all',
              kind: 'page-note' as const,
              appearance: 'sj-future-unknown',
              frame: { frameId: 'frame-unknown', kind: 'sj-future-frame', label: '미래 틀', continued: true },
              payload: { tone: 'info' as const, title: '알 수 없는 보기', body: '기본 모양으로 표시됩니다.' },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost({ translations: {} })} volume={volume} mode="crafted" />,
    )
    expect(container.querySelector('[data-sj-page="sj-unrecognized-page"][data-sj-page-variant="standard"]')).not.toBeNull()
    expect(container.querySelector('[data-frame-id="frame-unknown"][data-frame-kind="sj-future-frame"][data-frame-continued="true"][data-sj-frame="default"]')).not.toBeNull()
    expect(container.querySelector('[data-block="unknown-all"] [data-sj-note="default"]')).not.toBeNull()
  })

  it('proves G1 paired vocab, G2 char-grid fill + ignoreWhitespace, G9 callout, G16 phone drill, frames, and NoteCallout masking', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const onOpenVocab = vi.fn()
    const host = makeHost({ onOpenVocab })

    const { container } = render(
      <EbookChapterRenderer document={SEJONG_1_PROBE_DOCUMENT} host={host} volume={volume} mode="crafted" />,
    )

    const topicFrame = container.querySelector('[data-frame-id="sjp-f-topic1"][data-frame-kind="sj-topic-card"]')!
    expect(topicFrame.getAttribute('role')).toBe('group')
    expect(topicFrame.getAttribute('aria-label')).toBe('장소')
    expect(topicFrame.textContent).toContain('별나라')
    expect(topicFrame.textContent).toContain('Xứ sở Sao')
    expect(topicFrame.textContent).toContain('우리는 별나라로 여행합니다.')

    const chipBtn = topicFrame.querySelector('button[data-sj-vocab-chip]') as HTMLButtonElement
    expect(chipBtn.className).toContain('min-h-11')
    fireEvent.click(chipBtn)
    expect(onOpenVocab).toHaveBeenCalledWith(expect.objectContaining({ vocabId: 'sjp-v1', term: '별나라', meaning: 'Xứ sở Sao' }))

    expect(container.querySelector('[data-block="sjp-l-scene"] [data-line-role="callout"]')?.textContent).toContain('실례합니다, 역이 어디예요?')
    expect(container.querySelector('[data-block="sjp-grid-fill"] [data-fill-surface="sj-char-grid"]')).not.toBeNull()
    expect(container.querySelector('[data-block="sjp-t-phone"] [data-speaking-variant="sj-phone"][data-sj-speaking="phone"]')).not.toBeNull()
    expect(container.querySelectorAll('[data-block="sjp-t-phone"] [data-sj-phone-turn]')).toHaveLength(2)

    const gridBlock = SEJONG_1_PROBE_DOCUMENT.pages[8]!.blocks[0]!
    if (gridBlock.kind === 'exercise-fill') {
      const graded = gradeExerciseBlock(gridBlock, { 'sjp-gfb1': { kind: 'text', value: '달 마을' } })
      expect(graded.items.find((i) => i.itemId === 'sjp-gfb1')?.status).toBe('correct')
    }

    const NoteCallout = volume!.kit.coreKit.NoteCallout
    cleanup()
    const masked = render(
      <NoteCallout tone="info" title="듣기 대본" body="숨겨진 비밀 본문" translation="Bản dịch bí mật" appearance="sj-transcript">
        <p data-study-guide-masked="true">힌트만 보입니다.</p>
      </NoteCallout>,
    )
    expect(masked.container.textContent).toContain('듣기 대본')
    expect(masked.container.textContent).toContain('힌트만 보입니다.')
    expect(masked.container.textContent).not.toContain('숨겨진 비밀 본문')
    expect(masked.container.textContent).not.toContain('Bản dịch bí mật')
  })

  it('renders two-column review sheet with secondary accent and sj-review-title', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const { container } = render(
      <EbookChapterRenderer document={SEJONG_1_REVIEW_PROBE_DOCUMENT} host={makeHost()} volume={volume} mode="crafted" />,
    )
    expect(container.querySelector('[data-book="sejong/1"][data-chapter-accent="secondary"]')).not.toBeNull()
    expect(container.querySelector('[data-sj-heading="sj-review-title"]')).not.toBeNull()
    const sheet = container.querySelector('[data-frame-id="sjr-f1"][data-frame-kind="sj-review-sheet"]')!
    expect(sheet.querySelector('[data-frame-column="1"]')).not.toBeNull()
    expect(sheet.querySelector('[data-frame-column="2"]')).not.toBeNull()
    expect(screen.getByText('초급 9 · 91과~95과 · Sơ cấp 9 · Bài 91~95')).toBeTruthy()
  })

  it('supports sj-unnumbered on grouped fill, single picture choice, and write while keeping group numbers, source labels, and accessible input names', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        {
          pageId: 'p-unnum',
          pageOrder: 1,
          pageLabel: '125',
          pageKind: 'practice',
          blocks: [
            {
              blockId: 'u-fill',
              kind: 'exercise-fill',
              appearance: 'sj-unnumbered',
              exerciseVersion: 1,
              payload: {
                prompt: '빈칸을 완성하세요.',
                groups: [
                  {
                    groupId: 'g1',
                    assetId: 'probe-g1',
                    alt: '그룹 그림',
                    items: [
                      {
                        itemId: 'gf1',
                        segments: [
                          { kind: 'text', text: '가: ' },
                          { kind: 'blank', blankId: 'gb1', acceptedAnswers: ['산'] },
                        ],
                      },
                      {
                        itemId: 'gf2',
                        sourceLabel: '가',
                        segments: [
                          { kind: 'text', text: '나: ' },
                          { kind: 'blank', blankId: 'gb2', acceptedAnswers: ['강'] },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
            {
              blockId: 'u-choice',
              kind: 'exercise-choice',
              appearance: 'sj-unnumbered',
              exerciseVersion: 1,
              payload: {
                prompt: '알맞은 그림을 고르세요.',
                items: [
                  {
                    itemId: 'uc1',
                    options: [
                      { optionId: 'o1', label: '①', assetId: 'probe-opt-1' },
                      { optionId: 'o2', label: '②', assetId: 'probe-opt-2' },
                    ],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
            {
              blockId: 'u-write',
              kind: 'exercise-write',
              appearance: 'sj-unnumbered',
              exerciseVersion: 1,
              payload: {
                prompt: '짧은 글을 쓰세요.',
                surface: 'notebook',
                items: [
                  { itemId: 'uw1' },
                  { itemId: 'uw2', sourceLabel: '보충' },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} host={makeHost({ translations: {} })} volume={volume} mode="crafted" />,
    )

    const fillBlock = container.querySelector('[data-block="u-fill"][data-appearance="sj-unnumbered"]')!
    expect(fillBlock.querySelector('[data-item-group-number] [data-sj-item-number]')?.textContent).toBe('1')
    expect(fillBlock.querySelector('[data-sj-item-number][data-source-label="가"]')?.textContent).toBe('가')
    expect(fillBlock.querySelectorAll('input[aria-label]').length).toBe(2)

    const choiceBlock = container.querySelector('[data-block="u-choice"][data-appearance="sj-unnumbered"]')!
    expect(choiceBlock.querySelector('[data-sj-item-number]:not([data-source-label])')).not.toBeNull()
    expect(choiceBlock.querySelectorAll('button[aria-label]').length).toBeGreaterThanOrEqual(2)

    const writeBlock = container.querySelector('[data-block="u-write"][data-appearance="sj-unnumbered"]')!
    expect(writeBlock.querySelector('[data-item-label="보충"] [data-sj-item-number]')?.textContent).toBe('보충')
    expect(writeBlock.querySelectorAll('textarea[aria-label]').length).toBe(2)
  })

  it('supports round-2 sj-band, sj-plain, sj-mascot, sj-picture-cards, WordBank, and 4-column IllustrationGallery', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const { container } = render(
      <EbookChapterRenderer
        document={SEJONG_1_PROBE_DOCUMENT}
        host={makeHost({ resolveMediaUrl: (id) => `https://example.test/${id}.webp` })}
        volume={volume}
        mode="crafted"
      />,
    )

    const bandFrame = container.querySelector('[data-frame-id="sjp-v-hdr"][data-frame-kind="sj-band"][data-sj-frame="sj-band"]')
    expect(bandFrame).not.toBeNull()
    expect(bandFrame!.querySelector('[data-appearance="sj-mascot"] img')).not.toBeNull()

    const plainFrame = container.querySelector('[data-frame-id="sjp-open-cols"][data-frame-kind="sj-plain"][data-sj-frame="sj-plain"]')
    expect(plainFrame).not.toBeNull()
    expect(plainFrame!.querySelector('[data-frame-column="1"]')).not.toBeNull()
    expect(plainFrame!.querySelector('[data-frame-column="2"] [data-appearance="sj-mascot"]')).not.toBeNull()

    const picBlock = container.querySelector('[data-block="sjp-pr-bank"][data-appearance="sj-picture-cards"]')!
    expect(picBlock.querySelector('[data-sj-word-bank]')).not.toBeNull()
    expect(picBlock.querySelector('[data-sj-picture-grid]')).not.toBeNull()
    const cards = picBlock.querySelectorAll('[data-sj-picture-card]')
    expect(cards).toHaveLength(2)
    expect(cards[0]!.querySelectorAll('img')).toHaveLength(1)

    const gallery = container.querySelector('[data-sj-gallery]')
    expect(gallery).not.toBeNull()

    expect(container.querySelector('.sj-opener-comma-svg')).not.toBeNull()
    expect(container.querySelector('[data-sj-vocab-pair="sj-vocab-rows"]')).not.toBeNull()
  })

  it('pairs sj-expression vocab + example blocks and renders VisualOptionCard without aspect letterbox', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        {
          pageId: 'p-r3',
          pageOrder: 1,
          pageLabel: '123',
          pageKind: 'vocab',
          blocks: [
            {
              blockId: 'r3-vg',
              kind: 'vocab-grid',
              appearance: 'sj-expression',
              frame: { frameId: 'r3-expr', kind: 'sj-topic-card', label: '표현' },
              payload: {
                columns: 1,
                entries: [{ vocabId: 'r3-v1', term: '처음 뵙겠습니다 아주 긴 인사말 표현', assetId: 'probe-expr' }],
              },
            },
            {
              blockId: 'r3-ex',
              kind: 'example-box',
              appearance: 'sj-expression',
              frame: { frameId: 'r3-expr', kind: 'sj-topic-card', label: '표현' },
              payload: {
                lines: [{ lineId: 'r3-l1', text: '처음 뵙겠습니다.' }],
              },
            },
            {
              blockId: 'r3-choice',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '알맞은 그림을 고르세요.',
                items: [
                  {
                    itemId: 'r3-c1',
                    options: [
                      { optionId: 'o1', label: '①', assetId: 'probe-o1' },
                      { optionId: 'o2', label: '②', assetId: 'probe-o2' },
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

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ translations: {}, resolveMediaUrl: (id) => `https://example.test/${id}.webp` })}
        volume={volume}
        mode="crafted"
      />,
    )

    const exprPair = container.querySelector('[data-sj-vocab-pair="sj-expression"]')
    expect(exprPair).not.toBeNull()
    expect(exprPair!.querySelector('[data-block="r3-vg"]')).not.toBeNull()
    expect(exprPair!.querySelector('[data-block="r3-ex"]')).not.toBeNull()
    expect(container.querySelectorAll('.sj-visual-option-media img')).toHaveLength(2)
  })

  it('hides sj-deco and sj-instr-icon illustrations from assistive technology by appearance regardless of slot name and omits missing images', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        {
          pageId: 'p-deco-test',
          pageOrder: 1,
          pageLabel: '124',
          pageKind: 'grammar',
          blocks: [
            {
              blockId: 'b-deco-present',
              kind: 'illustration',
              appearance: 'sj-deco',
              payload: { assetId: 'custom-slot-alpha', alt: '장식 그림' },
            },
            {
              blockId: 'b-icon-present',
              kind: 'illustration',
              appearance: 'sj-instr-icon',
              payload: { assetId: 'custom-slot-beta', alt: '듣기 아이콘' },
            },
            {
              blockId: 'b-icon-missing',
              kind: 'illustration',
              appearance: 'sj-instr-icon',
              payload: { assetId: 'missing-slot', alt: '없는 아이콘' },
            },
            {
              blockId: 'b-content-pic',
              kind: 'illustration',
              payload: { assetId: 'content-slot', alt: '내용 그림' },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({
          translations: {},
          resolveMediaUrl: (id) => (id === 'missing-slot' ? null : `https://example.test/${id}.webp`),
        })}
        volume={volume}
        mode="crafted"
      />,
    )

    const decoFigure = container.querySelector('[data-block="b-deco-present"] figure')!
    expect(decoFigure.getAttribute('aria-hidden')).toBe('true')
    expect(decoFigure.querySelector('img')?.getAttribute('alt')).toBe('')

    const iconFigure = container.querySelector('[data-block="b-icon-present"] figure')!
    expect(iconFigure.getAttribute('aria-hidden')).toBe('true')
    expect(iconFigure.querySelector('img')?.getAttribute('alt')).toBe('')

    const missingBlock = container.querySelector('[data-block="b-icon-missing"]')!
    expect(missingBlock.querySelector('img')).toBeNull()
    expect(missingBlock.querySelector('figure')).toBeNull()

    const contentImg = container.querySelector('[data-block="b-content-pic"] img')!
    expect(contentImg.getAttribute('alt')).toBe('내용 그림')
    expect(container.querySelector('[data-block="b-content-pic"] figure')?.getAttribute('aria-hidden')).toBeNull()
  })

  it('drops footer on chapter-opener, renders sj-audio capsule with AT text, and renders phone avatars or color fallback', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      runningFooter: { right: '바닥글 텍스트' },
      pages: [
        {
          pageId: 'p-open-nf',
          pageOrder: 1,
          pageLabel: '121',
          pageKind: 'chapter-opener',
          side: 'right',
          blocks: [
            {
              blockId: 'open-h',
              kind: 'section-heading',
              payload: { title: '별빛 인사', badge: '9과', level: 1 },
            },
          ],
        },
        {
          pageId: 'p-aud',
          pageOrder: 2,
          pageLabel: '128',
          pageKind: 'listening',
          side: 'left',
          blocks: [
            {
              blockId: 'b-aud',
              kind: 'example-box',
              appearance: 'sj-audio',
              payload: {
                lines: [
                  {
                    lineId: 'l-aud',
                    text: '듣기 음원',
                    audioCue: {
                      cueId: 'cue-1',
                      trackKey: 't-1',
                      label: 'Track 01',
                      startMs: 0,
                      endMs: 1000,
                      transcriptFallback: '오프라인 안내 문장입니다.',
                    },
                  },
                ],
              },
            },
            {
              blockId: 'b-phone',
              kind: 'speaking-drill',
              payload: {
                prompt: '1. 질문에 대답하세요.',
                variant: 'sj-phone',
                modelAssetId: 'probe-avatars',
                modelLines: [
                  { lineId: 'pl1', speaker: 'A', text: '안녕하세요?' },
                  { lineId: 'pl2', speaker: 'B', text: '대답하세요.' },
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
          translations: { 'line:l-aud': 'Bài nghe' },
          resolveMediaUrl: (id) => (id === 'probe-avatars' ? 'https://example.test/avatars.webp' : null),
          audioState: { activeCueId: 'cue-1', status: 'error' },
        })}
        volume={volume}
        mode="crafted"
      />,
    )

    const openerPage = container.querySelector('[data-sj-page="chapter-opener"]')!
    expect(openerPage.querySelector('[data-sj-footer]')).toBeNull()

    const audioBox = container.querySelector('[data-block="b-aud"] .sj-example-sj-audio')!
    expect(audioBox.textContent).toContain('듣기 음원')
    expect(audioBox.textContent).toContain('Bài nghe')
    expect(audioBox.textContent).toContain('오프라인 안내 문장입니다.')

    expect(container.querySelector('[data-block="b-phone"] .sj-prompt-num')?.textContent).toBe('1')
    expect(container.querySelectorAll('[data-block="b-phone"] .sj-phone-avatar-img')).toHaveLength(1)
    cleanup()

    const fallbackRender = render(
      <EbookChapterRenderer
        document={doc}
        host={makeHost({ translations: {}, resolveMediaUrl: () => null })}
        volume={volume}
        mode="crafted"
      />,
    )
    expect(fallbackRender.container.querySelectorAll('[data-block="b-phone"] .sj-phone-avatar-img')).toHaveLength(0)
    expect(fallbackRender.container.querySelectorAll('[data-block="b-phone"] .sj-phone-avatar-ring')).toHaveLength(1)
  })

  it('supports interactive line-drawing ExerciseMatch pairing, keyboard Escape, unpairing, and char-grid syllable cells', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const onAnswerChange = vi.fn()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'sejong/1',
      pages: [
        {
          pageId: 'p-match-cg',
          pageOrder: 1,
          pageLabel: '126',
          pageKind: 'practice',
          side: 'left',
          blocks: [
            {
              blockId: 'b-match',
              kind: 'exercise-match',
              exerciseVersion: 1,
              payload: {
                prompt: '1. 알맞은 것을 연결하세요.',
                leftItems: [
                  { itemId: 'L1', label: '별나라' },
                  { itemId: 'L2', label: '달나라' },
                ],
                rightOptions: [
                  { optionId: 'R1', label: '①', flagCode: 'KR' },
                  { optionId: 'R2', label: '②', flagCode: 'VN' },
                ],
                pairs: [
                  { itemId: 'L1', optionId: 'R1' },
                  { itemId: 'L2', optionId: 'R2' },
                ],
              },
            },
            {
              blockId: 'b-cg',
              kind: 'exercise-fill',
              exerciseVersion: 1,
              payload: {
                prompt: '1. 글을 읽고 답하세요.',
                surface: 'sj-char-grid',
                items: [
                  {
                    itemId: 'cg1',
                    flagCode: 'KR',
                    segments: [
                      { kind: 'text', text: '민수는 ' },
                      { kind: 'blank', blankId: 'cgb1', acceptedAnswers: ['한국'], size: 'xs' },
                      { kind: 'text', text: ' 사람이에요.' },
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
        host={makeHost({ translations: {}, onAnswerChange })}
        volume={volume}
        mode="crafted"
      />,
    )

    const leftBtns = container.querySelectorAll('[data-block="b-match"] .sj-match-node-left')
    const rightBtns = container.querySelectorAll('[data-block="b-match"] .sj-match-node-right')
    expect(leftBtns).toHaveLength(2)
    expect(rightBtns).toHaveLength(2)
    expect(leftBtns[0]!.className).toContain('min-h-11')

    fireEvent.click(leftBtns[0]!)
    expect(leftBtns[0]!.getAttribute('data-match-active')).toBe('true')
    fireEvent.keyDown(container.querySelector('[data-block="b-match"] .sj-match-board')!, { key: 'Escape' })
    expect(leftBtns[0]!.getAttribute('data-match-active')).toBeNull()

    fireEvent.click(leftBtns[0]!)
    fireEvent.click(rightBtns[1]!)
    expect(onAnswerChange).toHaveBeenCalledWith(
      { blockId: 'b-match', itemId: 'L1', exerciseVersion: 1 },
      { kind: 'match', optionId: 'R2' },
    )

    const cells = container.querySelectorAll('[data-block="b-cg"] .sj-cg-cell')
    expect(cells.length).toBeGreaterThanOrEqual(8)
    expect(container.querySelector('[data-block="b-cg"] input[data-ebook-blank]')).not.toBeNull()
  })

  it('produces identical markup when every blockId and frameId is renamed across a cloned unit', async () => {
    const volume = await loadVolumeDefinition('sejong/1')
    const blockMap = new Map<string, string>()
    const frameMap = new Map<string, string>()
    let bIdx = 0
    let fIdx = 0
    for (const page of SEJONG_1_PROBE_DOCUMENT.pages) {
      for (const block of page.blocks) {
        blockMap.set(block.blockId, `cloned-b-${String(++bIdx)}`)
        if (block.frame && !frameMap.has(block.frame.frameId)) {
          frameMap.set(block.frame.frameId, `cloned-f-${String(++fIdx)}`)
        }
      }
    }

    const remapIds = (node: unknown): unknown => {
      if (typeof node === 'string') return blockMap.get(node) ?? frameMap.get(node) ?? node
      if (Array.isArray(node)) return node.map(remapIds)
      if (node !== null && typeof node === 'object') {
        const out: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(node)) {
          out[k] = remapIds(v)
        }
        return out
      }
      return node
    }

    const clonedDoc = remapIds(SEJONG_1_PROBE_DOCUMENT) as EbookChapterDocument

    const clonedTranslations: Record<string, string> = {}
    for (const [key, value] of Object.entries(SEJONG_1_PROBE_TRANSLATIONS_VI)) {
      const mappedKey = key
        .split(':')
        .map((seg) => blockMap.get(seg) ?? frameMap.get(seg) ?? seg)
        .join(':')
      clonedTranslations[mappedKey] = value
    }

    const normalize = (html: string, bIds: Iterable<string>, fIds: Iterable<string>): string => {
      let out = html
      const ordered = [...bIds, ...fIds].sort((a, b) => b.length - a.length)
      for (const id of ordered) {
        out = out.split(id).join('__ID__')
      }
      return out
    }

    const origRender = render(
      <EbookChapterRenderer
        document={SEJONG_1_PROBE_DOCUMENT}
        host={makeHost({ resolveMediaUrl: (id) => `https://example.test/${id}.webp` })}
        volume={volume}
        mode="crafted"
      />,
    )
    const origHtml = normalize(origRender.container.innerHTML, blockMap.keys(), frameMap.keys())
    cleanup()

    const clonedRender = render(
      <EbookChapterRenderer
        document={clonedDoc}
        host={makeHost({
          translations: clonedTranslations,
          resolveMediaUrl: (id) => `https://example.test/${id}.webp`,
        })}
        volume={volume}
        mode="crafted"
      />,
    )
    const clonedHtml = normalize(clonedRender.container.innerHTML, blockMap.values(), frameMap.values())
    expect(clonedHtml).toBe(origHtml)
  })
})
