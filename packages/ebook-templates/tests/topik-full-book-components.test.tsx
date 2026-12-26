import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  TOPIK_RECIPE_SHOWCASE_DOCUMENT,
  TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI,
} from '../fixtures/topik-recipe-showcase.ts'
import {
  EbookChapterRenderer,
  formatDefaultEbookMessage,
  type EbookHostMessageKey,
  type EbookRuntimeHost,
} from '../src/core/renderer/index.ts'
import {
  buildWongojiModelRows,
  checkNoReusedDeletedIds,
  collectEbookDocumentIds,
  collectPageEvidenceAnchorReport,
  countWongojiPackedRows,
  ebookChapterDocumentSchema,
  extractTranslationKeys,
  migrateEbookDocument,
  translationKey,
  validateCustomBlockPayload,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'
import { topikRecipeManifest } from '../src/volumes/topik/topik-2-recipe/manifest.ts'
import { TOPIK_LEVEL_OPENER_TYPE_ID } from '../src/series/topik/blocks/level-opener.schema.ts'
import { TOPIK_LISTENING_TRANSCRIPT_TYPE_ID } from '../src/series/topik/blocks/listening-transcript.schema.ts'
import { TOPIK_Q53_INFOGRAPHIC_TYPE_ID } from '../src/series/topik/blocks/q53-infographic.schema.ts'
import { TOPIK_RECIPE_PATTERN_TYPE_ID } from '../src/series/topik/blocks/recipe-pattern.schema.ts'

afterEach(cleanup)

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-topik', chapterId: 'ch-full', revisionId: 'rev-1' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, disabled, ariaLabel, type = 'button' }) => (
        <button type={type} onClick={onClick} disabled={disabled} aria-label={ariaLabel}>
          {children}
        </button>
      ),
      Input: ({ value, onChange, ariaLabel, disabled }) => (
        <input value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} disabled={disabled} />
      ),
      Textarea: ({ value, onChange, ariaLabel, disabled }) => (
        <textarea value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} disabled={disabled} />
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
    showTranslation: false,
    translationLang: 'vi',
    translations: {},
    ...overrides,
  }
}

function buildFullComponentsDoc(): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'topik/topik-2-recipe',
    chapterAccent: 'primary',
    pages: [
      {
        pageId: 'fb-p1-level',
        pageOrder: 1,
        pageLabel: '13',
        pageKind: 'level-opener',
        blocks: [
          {
            blockId: 'fb-level-opener',
            kind: 'custom',
            payload: {
              customTypeId: TOPIK_LEVEL_OPENER_TYPE_ID,
              payloadVersion: 1,
              fallbackText: '3급 배점 130점',
              data: {
                levelNumber: '3',
                levelUnit: '급',
                scoreLabel: '배점',
                scoreValue: '130점',
                groups: [
                  {
                    groupId: 'g1',
                    rows: [
                      {
                        nodes: [
                          { label: '읽기 [1~2]번', sublabel: '**<알맞은 문법>**' },
                          { label: '읽기 [3~4]번', sublabel: '<유사 문법>' },
                        ],
                      },
                    ],
                  },
                ],
              },
            },
          },
        ],
      },
      {
        pageId: 'fb-p2-ranking-tables',
        pageOrder: 2,
        pageLabel: '155',
        pageKind: 'content',
        blocks: [
          {
            blockId: 'fb-rank-2col',
            kind: 'cue-table',
            payload: {
              caption: 'Ranking 10',
              badge: '꼭 외워야 할 표현 1/9',
              layout: 'two-col',
              headers: ['번호', '표현'],
              headerHidden: false,
              footnote: '※ 시험에 자주 출제되는 표현입니다.',
              rows: [
                { lineId: 'r1', cells: ['01', '-는 게 좋다.'] },
                { lineId: 'r2', cells: ['02', '-아/어야 하다.'] },
                { lineId: 'r3', cells: ['03', '그래서 ____'] },
                { lineId: 'r4', cells: ['04', '-는 게 중요하다.'] },
              ],
            },
          },
          {
            blockId: 'fb-vocab-3col',
            kind: 'cue-table',
            payload: {
              layout: 'vocab-columns',
              headers: ['찬성 표현', '반대 표현', '기타 표현'],
              headerHidden: true,
              rows: [
                { lineId: 'vc1', cells: ['찬성하다 = 동의하다', '반대하다 = 반박하다', '주장하다'] },
                { lineId: 'vc2', cells: ['공감하다', '비판하다', '제시하다'] },
              ],
            },
          },
          {
            blockId: 'fb-grouped-3lvl',
            kind: 'cue-table',
            payload: {
              headers: ['대분류', '중분류', '소분류'],
              rows: [
                { lineId: 'g1', group: 'cat1', subGroup: 'sub1', cells: ['01 삶의 자세', '대인관계', '바람직한 인간관계'] },
                { lineId: 'g2', group: 'cat1', subGroup: 'sub1', cells: ['01 삶의 자세', '대인관계', '문화상대주의'] },
                { lineId: 'g3', group: 'cat1', subGroup: 'sub2', cells: ['01 삶의 자세', '바람직한 대화법', '올바른 사과의 방법'] },
              ],
            },
          },
        ],
      },
      {
        pageId: 'fb-p3-bogi-artifacts',
        pageOrder: 3,
        pageLabel: '120',
        pageKind: 'exercise',
        blocks: [
          {
            blockId: 'fb-exam-banner',
            kind: 'section-heading',
            payload: {
              level: 3,
              badge: '3급 실전모의고사',
              title: 'TOPIK Ⅱ 듣기',
              subtitle: '(1번 ~ 20번)',
            },
          },
          {
            blockId: 'fb-bogi',
            kind: 'example-box',
            payload: {
              variant: 'bogi',
              label: '보기',
              lines: [{ lineId: 'bogi-1', text: '상업적 공간으로 채워진 거리를 보며 눈살을 찌푸리는 이들도 많다.' }],
            },
          },
          {
            blockId: 'fb-ordering',
            kind: 'example-box',
            payload: {
              variant: 'ordering',
              lines: [
                { lineId: 'ord-1', speaker: '(가)', text: '환경 보호를 위해 포장 없이 내용물만 판매하는 가게가 있다.' },
                { lineId: 'ord-2', speaker: '(나)', text: '사람들이 용기에 든 물품을 사려면 빈 통을 준비해 가야 한다.' },
              ],
            },
          },
          {
            blockId: 'fb-browser',
            kind: 'artifact-card',
            payload: {
              variant: 'browser-window',
              title: '룸메이트 구함.',
              lines: [{ lineId: 'br-1', text: '함께 ({{blank:ㄱ}}).' }],
            },
          },
          {
            blockId: 'fb-chalkboard',
            kind: 'artifact-card',
            payload: {
              variant: 'chalkboard-poster',
              title: '회원 모집',
              avatarAssetId: '11111111-1111-4111-8111-111111111111',
              lines: [{ lineId: 'cb-1', text: '차 사랑 동아리에서 회원을 모집합니다.' }],
            },
          },
          {
            blockId: 'fb-ad-banner',
            kind: 'artifact-card',
            payload: {
              variant: 'ad-banner',
              lines: [{ lineId: 'ad-1', text: '몸에 좋은 영양소가 가득~ 매일 아침 신선함을 마셔요.' }],
            },
          },
          {
            blockId: 'fb-notice-banner',
            kind: 'artifact-card',
            payload: {
              variant: 'notice-banner',
              title: '인주시 캠핑장 이용 안내',
              fields: [{ fieldId: 'nf-1', label: '이용 기간', value: '3월 ~ 11월' }],
              lines: [{ lineId: 'nl-1', text: '당일 예약 불가' }],
            },
          },
        ],
      },
      {
        pageId: 'fb-p4-q53-infographic',
        pageOrder: 4,
        pageLabel: '134',
        pageKind: 'exercise',
        studyGuideMode: 'worked-example',
        evidenceLinks: [
          {
            linkId: 'lnk-org',
            fromAnchor: 'inline:w-org',
            toAnchors: ['inline:info-org'],
            side: 'top',
            tone: 'writing',
            targetSummary: '조사 기관: 결혼문화연구소',
          },
          {
            linkId: 'lnk-reason',
            fromAnchor: 'inline:w-reason',
            toAnchors: ['inline:info-r1'],
            side: 'top',
            tone: 'writing',
            targetSummary: '1위: 양육비 부담',
          },
        ],
        blocks: [
          {
            blockId: 'fb-q53-info',
            kind: 'custom',
            payload: {
              customTypeId: TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
              payloadVersion: 1,
              fallbackText: '결혼문화연구소 조사 결과',
              data: {
                layout: 'rounded',
                meta: [
                  { label: '조사 기관', value: '[[info-org|결혼문화연구소]]' },
                  { label: '조사 대상', value: '20대 이상 성인 남녀 3,000명' },
                ],
                panels: [
                  {
                    kind: 'chart',
                    title: '아이를 꼭 낳아야 하는가',
                    chart: {
                      chartType: 'bar-horizontal',
                      title: '아이를 꼭 낳아야 하는가',
                      unit: '%',
                      series: [
                        { seriesId: 'male', label: '남', values: [80, 20] },
                        { seriesId: 'female', label: '여', values: [67, 33] },
                      ],
                      categories: [
                        { categoryId: 'yes', label: '그렇다' },
                        { categoryId: 'no', label: '아니다' },
                      ],
                    },
                  },
                  {
                    kind: 'ranked-table',
                    title: "'아니다'라고 응답한 이유",
                    columns: ['남', '여'],
                    rows: [
                      { rank: '1위', cells: ['[[info-r1|양육비 부담]]', '자유로운 생활'] },
                      { rank: '2위', cells: ['자유로운 생활', '직장 생활 유지'] },
                    ],
                  },
                ],
              },
            },
          },
          {
            blockId: 'fb-q53-write',
            kind: 'exercise-write',
            exerciseVersion: 1,
            payload: {
              surface: 'notebook',
              items: [
                {
                  itemId: 'q53-item',
                  sourceLabel: '53',
                  prompt: '다음을 참고하여 글을 쓰시오. (30점)',
                  displayModelInGrid: true,
                  sampleAnswer: '([[w-org|결혼문화연구소]])에서 조사한 결과 [[w-reason|양육비 부담]]이 1위였다.',
                  sourceCitation: 'TOPIKⅡ <52회 쓰기 53번>',
                },
              ],
            },
          },
        ],
      },
      {
        pageId: 'fb-p5-patterns-outline-q54',
        pageOrder: 5,
        pageLabel: '275',
        pageKind: 'content',
        blocks: [
          {
            blockId: 'fb-chat-pattern',
            kind: 'custom',
            payload: {
              customTypeId: TOPIK_RECIPE_PATTERN_TYPE_ID,
              payloadVersion: 1,
              fallbackText: '유형 1 남자의 요구',
              data: {
                variant: 'chat-pattern',
                title: '유형 1 <남자의 요구>',
                summaryPair: {
                  leftSpeaker: '남자',
                  leftText: '연락하세요.',
                  rightSpeaker: '여자',
                  rightText: '네. 알겠습니다.',
                },
                turns: [
                  { speaker: 'male' },
                  { speaker: 'female' },
                  {
                    speaker: 'male',
                    expressions: ['연락하세요.', '연락해 보세요.', '연락해 보시겠어요?'],
                  },
                  { speaker: 'female', expressions: ['네.'] },
                ],
                tip: '제일 일반적이면서 쉬운 유형이다.',
              },
            },
          },
          {
            blockId: 'fb-formula-pattern',
            kind: 'custom',
            payload: {
              customTypeId: TOPIK_RECIPE_PATTERN_TYPE_ID,
              payloadVersion: 1,
              fallbackText: "대응 유형 공식 A : B = A' : (B')",
              data: {
                variant: 'formula',
                lead: '대응: 두 내용이 어떤 관계에 의하여 서로 짝이 되는 유형',
                formula: "A : B = A' : (B')",
                choices: ["① B'", '② C', '③ D', '④ E'],
                steps: ['빈칸 앞과 뒤의 내용 중에서 유의어를 찾는다.', '접속사의 종류를 확인한다.'],
              },
            },
          },
          {
            blockId: 'fb-spiral-outline',
            kind: 'example-box',
            payload: {
              variant: 'spiral-outline',
              label: '개요',
              lines: [
                { lineId: 'sp-1', speaker: '1. 서론', text: '(1) 조기 교육의 의미' },
                { lineId: 'sp-2', speaker: '2. 본론', text: '(1) 조기 교육의 장점' },
              ],
            },
          },
          {
            blockId: 'fb-q54-write',
            kind: 'exercise-write',
            exerciseVersion: 1,
            payload: {
              surface: 'notebook',
              items: [
                {
                  itemId: 'q54-item',
                  sourceLabel: '54',
                  prompt: '다음을 주제로 하여 자신의 생각을 600~700자로 쓰시오. (50점)',
                  minChars: 600,
                  maxChars: 700,
                  exampleGridLabel: '[[ex-lbl|* 원고지 쓰기의 예]]',
                  exampleGridText: '우리 몸에서 주름이 가장 많은 곳은 바로 입술이다.',
                },
              ],
            },
          },
        ],
      },
      {
        pageId: 'fb-p6-protected-transcript',
        pageOrder: 6,
        pageLabel: '129',
        pageKind: 'exercise',
        studyGuideMode: 'worked-example',
        evidenceLinks: [
          {
            linkId: 'lnk-dl-1',
            fromAnchor: 'option:dl-q1-item:o1',
            toAnchors: ['inline:dl-proof'],
          },
        ],
        blocks: [
          {
            blockId: 'fb-dl-hidden',
            kind: 'custom',
            payload: {
              customTypeId: TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
              payloadVersion: 1,
              fallbackText: '채점 후 듣기 대본을 확인할 수 있습니다.',
              data: {
                title: '듣기 대본',
                audioCue: {
                  cueId: 'fb-dl-cue',
                  label: 'CD Track 12',
                  trackKey: 'cd1-track-12',
                  transcriptFallback: 'OFFLINE_SECRET_TRANSCRIPT_MUST_NOT_LEAK',
                },
                speakers: [
                  { speakerId: 'm', name: '남자' },
                  { speakerId: 'f', name: '여자' },
                ],
                lines: [
                  {
                    lineId: 'dl-1',
                    speakerId: 'm',
                    text: '[[dl-proof|SECRET_TRANSCRIPT_LINE_1]]',
                    audioCue: {
                      cueId: 'fb-dl-line-cue-1',
                      label: 'Line 1',
                      trackKey: 'cd1-track-12',
                      startMs: 0,
                      endMs: 4000,
                      transcriptFallback: 'LINE_FALLBACK_MUST_NOT_LEAK',
                    },
                  },
                  { lineId: 'dl-2', speakerId: 'f', text: 'SECRET_TRANSCRIPT_LINE_2' },
                ],
              },
            },
          },
          {
            blockId: 'fb-dl-q1',
            kind: 'exercise-choice',
            exerciseVersion: 1,
            payload: {
              items: [
                {
                  itemId: 'dl-q1-item',
                  prompt: '들은 내용으로 맞는 것을 고르십시오.',
                  options: [
                    { optionId: 'o1', label: '선택 1' },
                    { optionId: 'o2', label: '선택 2' },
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
}

describe('TOPIK II Full-Book Components (M1-M7, P1-P3) & Round 1 Blocker Regressions', () => {
  it('validates schema, templateVersion 3, opt-in custom anchors, namespaced Q53 charts, and rejects invalid/ragged/oversized payloads', () => {
    expect(topikRecipeManifest.templateVersion).toBe(3)
    const doc = buildFullComponentsDoc()
    const parsed = ebookChapterDocumentSchema.safeParse(doc)
    expect(parsed.success ? [] : parsed.error.issues).toEqual([])
    expect(migrateEbookDocument(doc).ok).toBe(true)

    const q53Report = collectPageEvidenceAnchorReport(doc.pages[3]!)
    expect(q53Report.anchors.has('inline:info-org')).toBe(true)
    expect(q53Report.anchors.has('inline:info-r1')).toBe(true)
    expect(q53Report.anchors.has('chart:fb-q53-info-p0:yes')).toBe(true)

    const q54Report = collectPageEvidenceAnchorReport(doc.pages[4]!)
    expect(q54Report.anchors.has('inline:ex-lbl')).toBe(true)

    const keys = extractTranslationKeys(doc)
    expect(keys).toContain('chartCategory:fb-q53-info-p0:yes')
    expect(keys).toContain('chartSeries:fb-q53-info-p0:male')
    expect(keys).toContain('line:dl-1')

    expect(validateCustomBlockPayload(TOPIK_Q53_INFOGRAPHIC_TYPE_ID, 1, { panels: [] }).status).toBe('invalid')
    expect(
      validateCustomBlockPayload(TOPIK_Q53_INFOGRAPHIC_TYPE_ID, 1, {
        layout: 'split-grid',
        panels: [{ kind: 'bullets', items: ['only one'] }],
      }).status,
    ).toBe('invalid')
    expect(
      validateCustomBlockPayload(TOPIK_Q53_INFOGRAPHIC_TYPE_ID, 1, {
        panels: [
          {
            kind: 'ranked-table',
            columns: ['남', '여'],
            rows: [
              { rank: '1위', cells: ['A', 'B'] },
              { rank: '2위', cells: ['Only one'] },
            ],
          },
        ],
      }).status,
    ).toBe('invalid')
    expect(
      validateCustomBlockPayload(TOPIK_LEVEL_OPENER_TYPE_ID, 1, {
        levelNumber: '3',
        scoreLabel: '배점',
        scoreValue: '130점',
        groups: [
          { groupId: 'dup', rows: [{ nodes: [{ label: 'A' }] }] },
          { groupId: 'dup', rows: [{ nodes: [{ label: 'B' }] }] },
        ],
      }).status,
    ).toBe('invalid')

    expect(countWongojiPackedRows('가'.repeat(50))).toBeGreaterThan(2)
    const badExampleTooLong = ebookChapterDocumentSchema.safeParse({
      ...doc,
      pages: [
        {
          pageId: 'p-bad-ex',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'w-bad',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'i1', exampleGridText: '가'.repeat(50) }],
              },
            },
          ],
        },
      ],
    })
    expect(badExampleTooLong.success).toBe(false)

    const badExampleLabelOnly = ebookChapterDocumentSchema.safeParse({
      ...doc,
      pages: [
        {
          pageId: 'p-bad-lbl',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'w-lbl',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'i1', exampleGridLabel: '* 예' }],
              },
            },
          ],
        },
      ],
    })
    expect(badExampleLabelOnly.success).toBe(false)

    const badSubGroupContinuation = ebookChapterDocumentSchema.safeParse({
      ...doc,
      pages: [
        {
          pageId: 'p-bad-sg',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'content',
          blocks: [
            {
              blockId: 't-sg',
              kind: 'cue-table',
              payload: {
                headers: ['A', 'B', 'C'],
                rows: [
                  { lineId: 'r1', group: 'g1', subGroup: 's1', cells: ['A', 'B1', 'C1'] },
                  { lineId: 'r2', group: 'g1', subGroup: 's1', cells: ['A', 'DIFFERENT_TEXT', 'C2'] },
                ],
              },
            },
          ],
        },
      ],
    })
    expect(badSubGroupContinuation.success).toBe(false)

    const badTranscriptNoCheckable = ebookChapterDocumentSchema.safeParse({
      ...doc,
      pages: [
        {
          pageId: 'p-bad-tr',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'content',
          blocks: [doc.pages[5]!.blocks[0]!],
        },
      ],
    })
    expect(badTranscriptNoCheckable.success).toBe(false)

    const legacyPronunciation = migrateEbookDocument(
      {
        schemaVersion: 1,
        templateKey: 'korean-general/book-1',
        pages: [
          {
            pageId: 'p-b1',
            pageOrder: 1,
            pageLabel: '1',
            pageKind: 'content',
            blocks: [
              {
                blockId: 'b1-pr',
                kind: 'custom',
                payload: {
                  customTypeId: 'korean-general/book-1:pronunciation-rule-box',
                  payloadVersion: 1,
                  fallbackText: '발음',
                  data: { examples: [{ written: '[[x|한]]', spoken: '[[x|한]]' }] },
                },
              },
            ],
          },
        ],
      },
      { tolerateUnknownBlocks: true },
    )
    expect(legacyPronunciation.ok).toBe(true)
  })

  it('renders M1-M7, P1-P2, translations, chalkboard avatar, split-grid headers, reading turns, and future payload fallback', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()
    const doc = buildFullComponentsDoc()

    const { container: crafted } = render(
      <EbookChapterRenderer
        document={doc}
        volume={volume}
        mode="crafted"
        host={makeHost({
          showTranslation: true,
          translations: {
            [translationKey.line('r1')]: 'Dịch dòng 01',
            [translationKey.customField('fb-chat-pattern', 'title')]: 'Dạng 1: Yêu cầu của nam',
          },
        })}
      />,
    )

    expect(crafted.querySelector('[data-custom-block="level-opener"]')?.textContent).toContain('130점')
    expect(crafted.querySelector('[data-tr-ranking-layout="two-col"]')?.textContent).toContain('표현')
    expect(crafted.querySelector('[data-tr-ranking-layout="two-col"]')?.textContent).toContain('Dịch dòng 01')
    expect(crafted.querySelector('[data-tr-ranking-badge]')?.textContent).toContain('꼭 외워야 할 표현 1/9')
    expect(crafted.querySelector('[data-tr-table-footnote]')?.textContent).toContain('자주 출제되는')
    expect(crafted.querySelector('[data-tr-ranking-layout="vocab-columns"] thead tr.sr-only')).not.toBeNull()
    expect(crafted.querySelector('[data-artifact-variant="chalkboard-poster"] img')).not.toBeNull()
    expect(crafted.querySelector('[data-custom-block="recipe-pattern"][data-pattern-variant="chat-pattern"]')?.textContent).toContain(
      'Dạng 1: Yêu cầu của nam',
    )
    expect(crafted.querySelector('[data-custom-block="q53-infographic"] [data-evidence-anchor="inline:info-org"]')).not.toBeNull()
    expect(crafted.querySelector('[data-wongoji-example-strip]')?.textContent).toContain('우')

    const { container: reading } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="reading" host={makeHost()} />,
    )
    const readingTurns = reading.querySelectorAll('[data-custom-block="recipe-pattern"][data-pattern-variant="chat-pattern"] ol li')
    expect(readingTurns.length).toBe(4)
    expect(reading.querySelector('[data-custom-block="level-opener"] strong')?.textContent).toBe('<알맞은 문법>')
    expect(reading.querySelector('[data-wongoji-example-strip]')?.textContent).toContain('원고지 쓰기의 예')

    const splitAndFutureDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-split-v2',
          pageOrder: 1,
          pageLabel: '136',
          pageKind: 'content',
          blocks: [
            {
              blockId: 'q53-split',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
                payloadVersion: 1,
                fallbackText: 'fallback split',
                data: {
                  layout: 'split-grid',
                  panels: [
                    { kind: 'bullets', title: 'LEFT_PANEL_TITLE', items: ['항목 1'] },
                    {
                      kind: 'ranked-table',
                      title: 'RIGHT_SPLIT_HEADER',
                      columns: ['남', '여'],
                      rows: [{ rank: '1위', cells: ['안정성', '보람'] }],
                    },
                  ],
                },
              },
            },
            {
              blockId: 'future-v2',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_LEVEL_OPENER_TYPE_ID,
                payloadVersion: 2,
                fallbackText: 'FUTURE_V2_FALLBACK_TEXT',
                data: {
                  levelNumber: '6',
                  scoreLabel: '배점',
                  scoreValue: '230점',
                  groups: [{ groupId: 'g1', rows: [{ nodes: [{ label: 'X' }] }] }],
                },
              },
            },
          ],
        },
      ],
    }
    const { container: splitView } = render(
      <EbookChapterRenderer document={splitAndFutureDoc} volume={volume} mode="crafted" host={makeHost()} />,
    )
    expect(splitView.textContent).toContain('LEFT_PANEL_TITLE')
    expect(splitView.textContent).toContain('RIGHT_SPLIT_HEADER')
    expect(splitView.textContent).toContain('남')
    expect(splitView.textContent).toContain('여')
    expect(splitView.textContent).toContain('FUTURE_V2_FALLBACK_TEXT')
    expect(splitView.textContent).not.toContain('230점')
  })

  it('keeps listening-transcript locked on worked-example pages and offline audio state until checked, while preserving playable audio buttons', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()
    const doc: EbookChapterDocument = {
      ...buildFullComponentsDoc(),
      pages: [buildFullComponentsDoc().pages[5]!],
    }

    for (const mode of ['crafted', 'reading'] as const) {
      const { container: locked } = render(
        <EbookChapterRenderer
          document={doc}
          volume={volume}
          mode={mode}
          host={makeHost({
            audioState: { activeCueId: 'fb-dl-cue', status: 'offline' },
          })}
        />,
      )
      expect(locked.textContent).not.toContain('SECRET_TRANSCRIPT_LINE_1')
      expect(locked.textContent).not.toContain('OFFLINE_SECRET_TRANSCRIPT_MUST_NOT_LEAK')
      expect(locked.textContent).not.toContain('LINE_FALLBACK_MUST_NOT_LEAK')
      expect(locked.querySelector('button[aria-label*="CD Track 12"]')).not.toBeNull()
      expect(locked.querySelector('button[aria-label*="Line 1"]')).not.toBeNull()
      expect(locked.querySelector('[data-study-guide-masked="true"]')).not.toBeNull()

      const { container: unlocked } = render(
        <EbookChapterRenderer
          document={doc}
          volume={volume}
          mode={mode}
          host={makeHost({
            answers: {
              'fb-dl-q1:dl-q1-item': {
                value: { kind: 'choice', optionIds: ['o1'] },
                checked: true,
                exerciseVersion: 1,
              },
            },
          })}
        />,
      )
      expect(unlocked.textContent).toContain('SECRET_TRANSCRIPT_LINE_1')
      expect(unlocked.textContent).toContain('SECRET_TRANSCRIPT_LINE_2')
      cleanup()
    }
  })

  it('renders TOPIK_RECIPE_SHOWCASE_DOCUMENT cleanly with Q54 600~700 char limits', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()
    expect(ebookChapterDocumentSchema.safeParse(TOPIK_RECIPE_SHOWCASE_DOCUMENT).success).toBe(true)

    const { container } = render(
      <EbookChapterRenderer
        document={TOPIK_RECIPE_SHOWCASE_DOCUMENT}
        volume={volume}
        mode="crafted"
        host={makeHost({ translations: TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI })}
      />,
    )
    expect(container.textContent).toContain('600')
    expect(container.textContent).toContain('700')
    expect(container.querySelector('[data-custom-block="q53-infographic"]')).not.toBeNull()
  })

  it('locks Round 2 regressions: transcript translation/legacy revealAfterCheck, Q53 derived IDs/titles, spanned/custom translations, blank wongoji anchor, diff IDs, and media-free transcript', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    // #1a: block:<id> translation must not leak while locked, and must render when unlocked even without data.title
    const baseTranscriptDoc: EbookChapterDocument = {
      ...buildFullComponentsDoc(),
      pages: [buildFullComponentsDoc().pages[5]!],
    }
    const untitledTranscriptDoc: EbookChapterDocument = {
      ...baseTranscriptDoc,
      pages: [
        {
          ...baseTranscriptDoc.pages[0]!,
          blocks: baseTranscriptDoc.pages[0]!.blocks.map((block) =>
            block.blockId === 'fb-dl-hidden' && block.kind === 'custom'
              ? { ...block, payload: { ...block.payload, data: { ...block.payload.data, title: undefined } } }
              : block,
          ),
        },
      ],
    }
    const transcriptTranslations = {
      [translationKey.customField('fb-dl-hidden', 'title')]: 'Tieu de ban ghi am',
      [translationKey.block('fb-dl-hidden')]: 'SECRET_WHOLE_BLOCK_TRANSLATION',
    }
    for (const mode of ['crafted', 'reading'] as const) {
      const { container: lockedView } = render(
        <EbookChapterRenderer
          document={baseTranscriptDoc}
          volume={volume}
          mode={mode}
          host={makeHost({ showTranslation: true, translations: transcriptTranslations })}
        />,
      )
      expect(lockedView.textContent).toContain('Tieu de ban ghi am')
      expect(lockedView.textContent).not.toContain('SECRET_WHOLE_BLOCK_TRANSLATION')

      const { container: unlockedUntitled } = render(
        <EbookChapterRenderer
          document={untitledTranscriptDoc}
          volume={volume}
          mode={mode}
          host={makeHost({
            showTranslation: true,
            translations: transcriptTranslations,
            answers: {
              'fb-dl-q1:dl-q1-item': {
                value: { kind: 'choice', optionIds: ['o1'] },
                checked: true,
                exerciseVersion: 1,
              },
            },
          })}
        />,
      )
      expect(unlockedUntitled.textContent).toContain('SECRET_WHOLE_BLOCK_TRANSLATION')
      cleanup()
    }

    // #1b: legacy dialogue with revealAfterCheck fails strict validation and fails closed in tolerant migration
    const legacyRevealDialogue = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-legacy-dl',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'dl-legacy',
              kind: 'dialogue',
              payload: {
                revealAfterCheck: true,
                speakers: [{ speakerId: 'm', name: '남자' }],
                lines: [{ lineId: 'dl-leg-1', speakerId: 'm', text: 'LEGACY_SECRET_LINE' }],
              },
            },
          ],
        },
      ],
    }
    expect(ebookChapterDocumentSchema.safeParse(legacyRevealDialogue).success).toBe(false)
    const migratedLegacy = migrateEbookDocument(legacyRevealDialogue, { tolerateUnknownBlocks: true })
    expect(migratedLegacy.ok).toBe(true)
    if (migratedLegacy.ok) {
      expect(migratedLegacy.replacedBlocks.length).toBe(1)
      expect(JSON.stringify(migratedLegacy.document)).not.toContain('LEGACY_SECRET_LINE')
    }

    // #5: Q53 derived chart blockId collision and scopedId > 120 overflow
    const chartPanel = {
      kind: 'chart' as const,
      title: 'PANEL_HEAD',
      chart: {
        chartType: 'bar' as const,
        title: 'DISTINCT_CHART_TITLE',
        categories: [{ categoryId: 'c1', label: 'A' }],
        series: [{ seriesId: 's1', label: 'S', values: [50] }],
      },
    }
    const collidingQ53 = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-col',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'content',
          blocks: [
            { blockId: 'q-p0', kind: 'page-note', payload: { tone: 'info', body: 'collision' } },
            {
              blockId: 'q',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
                payloadVersion: 1,
                fallbackText: 'q53',
                data: { panels: [chartPanel] },
              },
            },
          ],
        },
      ],
    }
    expect(ebookChapterDocumentSchema.safeParse(collidingQ53).success).toBe(false)

    const longBlockIdQ53 = {
      ...collidingQ53,
      pages: [
        {
          ...collidingQ53.pages[0]!,
          blocks: [
            {
              blockId: 'q'.repeat(120),
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
                payloadVersion: 1,
                fallbackText: 'q53',
                data: { panels: [chartPanel] },
              },
            },
          ],
        },
      ],
    }
    expect(ebookChapterDocumentSchema.safeParse(longBlockIdQ53).success).toBe(false)

    // #6: distinct panel.title vs panel.chart.title + chart title translation preserved (both distinct and identical)
    const q53TitlesDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-q53-titles',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'content',
          blocks: [
            {
              blockId: 'q53-t',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_Q53_INFOGRAPHIC_TYPE_ID,
                payloadVersion: 1,
                fallbackText: 'q53',
                data: {
                  panels: [
                    chartPanel,
                    {
                      kind: 'chart',
                      title: 'SAME_TITLE',
                      chart: {
                        chartType: 'bar',
                        title: 'SAME_TITLE',
                        categories: [{ categoryId: 'c2', label: 'B' }],
                        series: [{ seriesId: 's2', label: 'S2', values: [60] }],
                      },
                    },
                  ],
                },
              },
            },
          ],
        },
      ],
    }
    expect(ebookChapterDocumentSchema.safeParse(q53TitlesDoc).success).toBe(true)
    const { container: q53TitleView } = render(
      <EbookChapterRenderer
        document={q53TitlesDoc}
        volume={volume}
        mode="crafted"
        host={makeHost({
          showTranslation: true,
          translations: {
            [translationKey.block('q53-t-p0')]: 'DICH_CHART_TITLE_P0',
            [translationKey.block('q53-t-p1')]: 'DICH_SAME_TITLE_P1',
          },
        })}
      />,
    )
    expect(q53TitleView.textContent).toContain('PANEL_HEAD')
    expect(q53TitleView.textContent).toContain('DISTINCT_CHART_TITLE')
    expect(q53TitleView.textContent).toContain('DICH_CHART_TITLE_P0')
    expect(q53TitleView.textContent).toContain('DICH_SAME_TITLE_P1')
    cleanup()

    // #8: 2-col cue-table with subGroup keeps continuation row translation, and recipe-pattern + level-opener render all field translations
    const translationsDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-tr-fields',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'content',
          blocks: [
            {
              blockId: 'ct-2col-sg',
              kind: 'cue-table',
              payload: {
                headers: ['어휘', '의미'],
                rows: [
                  { lineId: 'ct-r1', subGroup: 'sg1', cells: ['단어1', '공통뜻'] },
                  { lineId: 'ct-r2', subGroup: 'sg1', cells: ['단어2', '공통뜻'] },
                ],
              },
            },
            {
              blockId: 'lo-tr',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_LEVEL_OPENER_TYPE_ID,
                payloadVersion: 1,
                fallbackText: '3급',
                data: {
                  levelNumber: '3',
                  scoreLabel: '배점',
                  scoreValue: '130점',
                  groups: [{ groupId: 'g1', rows: [{ nodes: [{ label: '듣기' }] }] }],
                },
              },
            },
            {
              blockId: 'rp-chat-tr',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_RECIPE_PATTERN_TYPE_ID,
                payloadVersion: 1,
                fallbackText: 'chat',
                data: {
                  variant: 'chat-pattern',
                  title: '유형 제목',
                  summaryPair: { leftSpeaker: '남', leftText: '질문', rightSpeaker: '여', rightText: '대답' },
                  turns: [{ speaker: 'male', expressions: ['표현'] }],
                },
              },
            },
            {
              blockId: 'rp-form-tr',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_RECIPE_PATTERN_TYPE_ID,
                payloadVersion: 1,
                fallbackText: 'formula',
                data: {
                  variant: 'formula',
                  formula: 'A + B',
                  choices: ['①', '②'],
                },
              },
            },
          ],
        },
      ],
    }
    expect(ebookChapterDocumentSchema.safeParse(translationsDoc).success).toBe(true)
    const { container: trView } = render(
      <EbookChapterRenderer
        document={translationsDoc}
        volume={volume}
        mode="crafted"
        host={makeHost({
          showTranslation: true,
          translations: {
            [translationKey.line('ct-r2')]: 'DICH_SPANNED_ROW_2',
            [translationKey.block('lo-tr')]: 'DICH_LO_BLOCK',
            [translationKey.customField('lo-tr', 'groups')]: 'DICH_LO_GROUPS',
            [translationKey.customField('lo-tr', 'scoreValue')]: 'DICH_LO_SCORE_VAL',
            [translationKey.customField('rp-chat-tr', 'summaryPair')]: 'DICH_SUMMARY_PAIR',
            [translationKey.customField('rp-chat-tr', 'turns')]: 'DICH_TURNS',
            [translationKey.customField('rp-form-tr', 'formula')]: 'DICH_FORMULA',
            [translationKey.customField('rp-form-tr', 'choices')]: 'DICH_CHOICES',
          },
        })}
      />,
    )
    expect(trView.textContent).toContain('DICH_SPANNED_ROW_2')
    expect(trView.textContent).toContain('DICH_LO_BLOCK')
    expect(trView.textContent).toContain('DICH_LO_GROUPS')
    expect(trView.textContent).toContain('DICH_LO_SCORE_VAL')
    expect(trView.textContent).toContain('DICH_SUMMARY_PAIR')
    expect(trView.textContent).toContain('DICH_TURNS')
    expect(trView.textContent).toContain('DICH_FORMULA')
    expect(trView.textContent).toContain('DICH_CHOICES')
    cleanup()

    // #9: blank-only exampleGridText retains evidence anchor on rendered grid cell
    const blankRows = buildWongojiModelRows('[[b|{{blank}}]]', 2)
    expect(blankRows.flat().some((cell) => cell.anchorIds?.includes('inline:b'))).toBe(true)
    const blankAnchorDoc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      pages: [
        {
          pageId: 'p-blank-wongoji',
          pageOrder: 1,
          pageLabel: '1',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'w-blank-a',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [{ itemId: 'wb1', exampleGridText: '[[b|{{blank}}]]' }],
              },
            },
          ],
        },
      ],
    }
    const { container: blankView } = render(
      <EbookChapterRenderer document={blankAnchorDoc} volume={volume} mode="crafted" host={makeHost()} />,
    )
    expect(blankView.querySelector('[data-evidence-anchor="inline:b"]')).not.toBeNull()
    cleanup()

    // Reg A: diff-semantics visits listening-transcript lineIds and Q53 derived chart IDs
    const allIds = collectEbookDocumentIds(buildFullComponentsDoc())
    expect(allIds.has('dl-1')).toBe(true)
    expect(allIds.has('dl-2')).toBe(true)
    expect(allIds.has('fb-q53-info-p0')).toBe(true)
    expect(checkNoReusedDeletedIds(new Set(['dl-1', 'fb-q53-info-p0']), buildFullComponentsDoc())).toEqual([
      'dl-1',
      'fb-q53-info-p0',
    ])

    // Reg B: listening-transcript disallows direct media assetId / avatarAssetId (trackKey-only)
    expect(
      validateCustomBlockPayload(TOPIK_LISTENING_TRANSCRIPT_TYPE_ID, 1, {
        audioCue: { cueId: 'c1', assetId: '00000000-0000-4000-8000-000000000001' },
        speakers: [{ speakerId: 'm', name: '남자' }],
        lines: [{ lineId: 'l1', speakerId: 'm', text: '안녕' }],
      }).status,
    ).toBe('invalid')
    expect(
      validateCustomBlockPayload(TOPIK_LISTENING_TRANSCRIPT_TYPE_ID, 1, {
        speakers: [{ speakerId: 'm', name: '남자', avatarAssetId: '00000000-0000-4000-8000-000000000001' }],
        lines: [{ lineId: 'l1', speakerId: 'm', text: '안녕' }],
      }).status,
    ).toBe('invalid')
  })

  it('suppresses exercise AudioTrigger transcriptFallback on after-check pages until checked and masks listening-transcript fallbackText when volume is null', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()
    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'p-ac-audio',
          pageOrder: 1,
          pageLabel: '131',
          pageKind: 'exercise-page',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'ex-ac-audio',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                audioCue: {
                  cueId: 'cue-ac-18',
                  trackKey: 'cd1-track-18',
                  assetId: null,
                  label: 'CD1 TRACK 18',
                  transcriptFallback: 'SECRET_OFFLINE_FALLBACK_SCRIPT',
                },
                items: [
                  {
                    itemId: 'q1',
                    prompt: '들은 내용으로 알맞은 것을 고르십시오.',
                    options: [
                      { optionId: 'q1-o1', label: '①' },
                      { optionId: 'q1-o2', label: '②' },
                    ],
                    correctOptionIds: ['q1-o1'],
                  },
                ],
              },
            },
            {
              blockId: 'lt-ac-18',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
                payloadVersion: 1,
                fallbackText: 'RAW_FALLBACK_TEXT_MUST_STAY_MASKED',
                data: {
                  title: '듣기 대본',
                  speakers: [{ speakerId: 'm', name: '남자' }],
                  lines: [{ lineId: 'l1', speakerId: 'm', text: 'SECRET_LINE_TEXT' }],
                },
              },
            },
          ],
        },
      ],
    }

    for (const mode of ['crafted', 'reading'] as const) {
      const { container: locked } = render(
        <EbookChapterRenderer
          document={doc}
          volume={volume}
          mode={mode}
          host={makeHost({ audioState: { activeCueId: 'cue-ac-18', status: 'offline' } })}
        />,
      )
      expect(locked.textContent).not.toContain('SECRET_OFFLINE_FALLBACK_SCRIPT')
      expect(locked.textContent).not.toContain('SECRET_LINE_TEXT')
      cleanup()

      const { container: unlocked } = render(
        <EbookChapterRenderer
          document={doc}
          volume={volume}
          mode={mode}
          host={makeHost({
            audioState: { activeCueId: 'cue-ac-18', status: 'offline' },
            answers: {
              'ex-ac-audio:q1': {
                value: { kind: 'choice', optionIds: ['q1-o1'] },
                checked: true,
                exerciseVersion: 1,
              },
            },
          })}
        />,
      )
      expect(unlocked.textContent).toContain('SECRET_OFFLINE_FALLBACK_SCRIPT')
      expect(unlocked.textContent).toContain('SECRET_LINE_TEXT')
      cleanup()
    }

    const { container: degradedLocked } = render(
      <EbookChapterRenderer
        document={doc}
        volume={null}
        mode="reading"
        host={makeHost({ audioState: { activeCueId: 'cue-ac-18', status: 'offline' } })}
      />,
    )
    expect(degradedLocked.textContent).not.toContain('RAW_FALLBACK_TEXT_MUST_STAY_MASKED')
    expect(degradedLocked.textContent).not.toContain('SECRET_OFFLINE_FALLBACK_SCRIPT')
    cleanup()
  })

  it('deduplicates locked after-check hints, stacks wide Ranking tables on mobile, strips double arrows, hides disabled check on worked-example, and keeps mobile chips inline', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'mob-p1-worked',
          pageOrder: 1,
          pageLabel: '16',
          pageKind: 'exercise',
          studyGuideMode: 'worked-example',
          evidenceLinks: [
            {
              linkId: 'lnk-m1',
              fromAnchor: 'option:q1:q1-o2',
              toAnchors: ['inline:ev-m1'],
              verdict: 'correct',
              targetSummary: '행동: 의외',
            },
          ],
          blocks: [
            {
              blockId: 'mob-h-dup',
              kind: 'section-heading',
              payload: { level: 2, title: '읽기 1번~2번 | 예상문제', subtitle: '▶연결어미' },
            },
            {
              blockId: 'mob-rank',
              kind: 'cue-table',
              payload: {
                caption: 'Ranking 30 (01~18)',
                headers: ['순위', '문법', '문법의 의미와 기능', '예문'],
                rows: [
                  { lineId: 'r1', cells: ['01', '-다가', '행동 전환: 의지', '집에 가다가 과자를 샀다.'] },
                ],
              },
            },
            {
              blockId: 'mob-ex-worked',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'q1',
                    sourceLabel: '1',
                    prompt: '휴대 전화를 ({{blank}}) 지나쳤다.',
                    options: [
                      { optionId: 'q1-o1', label: '① 보든지' },
                      { optionId: 'q1-o2', label: '② 보다가' },
                    ],
                    correctOptionIds: ['q1-o2'],
                  },
                ],
              },
            },
            {
              blockId: 'mob-note-worked',
              kind: 'page-note',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: '정답은 ②번 [[ev-m1|행동: 의외]]' },
            },
          ],
        },
        {
          pageId: 'mob-p2-after',
          pageOrder: 2,
          pageLabel: '18',
          pageKind: 'exercise',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'mob-ex-after',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'y1',
                    sourceLabel: '1',
                    prompt: 'Q1',
                    options: [
                      { optionId: 'y1-o1', label: '① A' },
                      { optionId: 'y1-o2', label: '② B' },
                    ],
                    correctOptionIds: ['y1-o1'],
                  },
                ],
              },
            },
            {
              blockId: 'mob-n-y1',
              kind: 'page-note',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: 'SECRET_NOTE_1' },
            },
            {
              blockId: 'mob-n-y2',
              kind: 'page-note',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: 'SECRET_NOTE_2' },
            },
            {
              blockId: 'mob-n-y3',
              kind: 'page-note',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: 'SECRET_NOTE_3' },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="crafted" host={makeHost()} />,
    )

    const labelSection = container.querySelector('[data-section-variant="label"]')
    expect(labelSection?.textContent).toContain('▶ 연결어미')
    expect(labelSection?.textContent).not.toContain('▶ ▶')

    const rankTable = container.querySelector('table[data-tr-ranking="true"]')
    expect(rankTable?.getAttribute('data-mobile-stack')).toBe('true')
    expect(rankTable?.querySelector('td[data-col-label="문법의 의미와 기능"]')).not.toBeNull()
    expect(rankTable?.querySelector('td[data-col-label="예문"][data-col-last="true"]')).not.toBeNull()

    const workedPage = container.querySelector('[data-page-id="mob-p1-worked"]')!
    expect(workedPage.querySelector('[data-exercise-footer]')).toBeNull()

    const optBtn = workedPage.querySelector('button[data-evidence-anchor="option:q1:q1-o2"]')!
    expect(optBtn.querySelector('[data-evidence-mobile-chips]')).not.toBeNull()

    const toggleBtn = workedPage.querySelector('.eb-study-guide-toggle') as HTMLButtonElement
    fireEvent.click(toggleBtn)
    expect(workedPage.querySelector('[data-exercise-footer]')).not.toBeNull()

    const afterPage = container.querySelector('[data-page-id="mob-p2-after"]')!
    const maskedHints = afterPage.querySelectorAll('[data-study-guide-masked="true"]')
    expect(maskedHints).toHaveLength(1)
    expect(afterPage.textContent).not.toContain('SECRET_NOTE_1')
    expect(afterPage.textContent).not.toContain('SECRET_NOTE_2')
    expect(afterPage.textContent).not.toContain('SECRET_NOTE_3')
    cleanup()

    const { container: readingContainer } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="reading" host={makeHost()} />,
    )
    const readingAfter = readingContainer.querySelector('[data-page-id="mob-p2-after"]')!
    expect(readingAfter.querySelectorAll('[data-study-guide-masked="true"]')).toHaveLength(1)
    expect(readingAfter.textContent).not.toContain('SECRET_NOTE_1')
    cleanup()
  })

  it('keeps parenthesized inline blanks indivisible and aligns exam item numbers with question baselines', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'ui-typo-p1',
          pageOrder: 1,
          pageLabel: '17',
          pageKind: 'exercise',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'ui-ex-1',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '[1~10] ({{blank}})에 들어갈 가장 알맞은 것을 고르십시오. (각 2점)',
                items: [
                  {
                    itemId: 'ui-q1',
                    sourceLabel: '1',
                    choiceLayout: 'row',
                    prompt: '운동장에서 ({{blank}}) 친구와 부딪혀서 넘어졌다.',
                    options: [
                      { optionId: 'ui-q1-o1', label: '① 축구할수록' },
                      { optionId: 'ui-q1-o2', label: '② 축구하던데' },
                    ],
                    correctOptionIds: ['ui-q1-o1'],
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
        volume={volume}
        mode="crafted"
        host={makeHost({
          showTranslation: true,
          translations: {
            'prompt:ui-ex-1': '[1~10] Hãy chọn đáp án phù hợp nhất để điền vào ({{blank}}). (mỗi câu 2 điểm)',
          },
        })}
      />,
    )

    const wraps = [...container.querySelectorAll('[data-inline-blank-wrap]')]
    expect(wraps.length).toBeGreaterThanOrEqual(3)
    const viWrap = wraps.find((el) => el.textContent?.includes(').'))
    expect(viWrap).toBeDefined()
    expect(viWrap?.className).toContain('whitespace-nowrap')
    expect(viWrap?.textContent?.startsWith('(')).toBe(true)
    expect(viWrap?.querySelector('[data-inline-blank]')).not.toBeNull()

    const item = container.querySelector('[data-tr-exam-item]')
    expect(item?.className).toContain('items-baseline')
    const num = container.querySelector('.tr-item-number')
    expect(num?.className).toContain('text-base')
    expect(num?.className).toContain('leading-snug')
    cleanup()
  })

  it('pairs preceding ad-banner/notice-banner inside exam question frames with graphic motifs and study-guide gating', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'ad-pair-p1',
          pageOrder: 1,
          pageLabel: '29',
          pageKind: 'exercise',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'ad-q1-banner',
              kind: 'artifact-card',
              payload: {
                variant: 'ad-banner',
                lines: [
                  { lineId: 'ad-q1-l1', text: '당신의 ==일정==을 지켜 드립니다.' },
                  { lineId: 'ad-q1-l2', text: '1분 1초라도 정확하게~' },
                ],
              },
            },
            {
              blockId: 'ad-q1-ex',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '[1~10] 다음은 무엇에 대한 글인지 고르십시오. (각 2점)',
                items: [
                  {
                    itemId: 'ad-q1-i1',
                    sourceLabel: '1',
                    choiceLayout: 'row',
                    options: [
                      { optionId: 'ad-q1-o1', label: '① 달력' },
                      { optionId: 'ad-q1-o2', label: '② 시계' },
                    ],
                    correctOptionIds: ['ad-q1-o2'],
                  },
                ],
              },
            },
            {
              blockId: 'ad-q8-banner',
              kind: 'artifact-card',
              payload: {
                variant: 'ad-banner',
                lines: [
                  { lineId: 'ad-q8-l1', text: '• 검사 전날 밤 9시 이후에는 아무것도 드시면 안 됩니다.' },
                ],
              },
            },
            {
              blockId: 'ad-q8-ex',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'ad-q8-i1',
                    sourceLabel: '8',
                    choiceLayout: 'row',
                    options: [
                      { optionId: 'ad-q8-o1', label: '① 상품 안내' },
                      { optionId: 'ad-q8-o2', label: '② 주의 사항' },
                    ],
                    correctOptionIds: ['ad-q8-o2'],
                  },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="crafted" host={makeHost()} />,
    )

    const q1Block = container.querySelector('[data-block="ad-q1-ex"]')!
    expect(q1Block.getAttribute('data-study-guide-block')).toBe('hidden')
    const promptEl = q1Block.querySelector('[data-tr-block-prompt]')!
    const bannerEl = q1Block.querySelector('[data-artifact-variant="ad-banner"]')!
    expect(bannerEl).not.toBeNull()
    expect(bannerEl.closest('[data-item-materials]')).not.toBeNull()
    expect(promptEl.compareDocumentPosition(bannerEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeGreaterThan(0)
    expect(bannerEl.getAttribute('data-ad-motif')).toMatch(/^(facets|bokeh|botanical|ribbon|rings)$/)

    const q1Item = q1Block.querySelector('[data-tr-exam-item]')!
    expect(q1Item.className).toContain('items-start')

    const q8Block = container.querySelector('[data-block="ad-q8-ex"]')!
    const q8Banner = q8Block.querySelector('[data-artifact-variant="ad-banner"]')!
    expect(q8Banner.getAttribute('data-ad-motif')).toBe('pinned')
    cleanup()

    const { container: checkedContainer } = render(
      <EbookChapterRenderer
        document={doc}
        volume={volume}
        mode="crafted"
        host={makeHost({
          answers: {
            'ad-q1-ex:ad-q1-i1': {
              value: { kind: 'choice', optionIds: ['ad-q1-o2'] },
              checked: true,
              exerciseVersion: 1,
            },
          },
        })}
      />,
    )
    expect(checkedContainer.querySelector('[data-block="ad-q1-ex"]')?.getAttribute('data-study-guide-block')).toBe('visible')
    expect(checkedContainer.querySelector('[data-block="ad-q8-ex"]')?.getAttribute('data-study-guide-block')).toBe('hidden')
    cleanup()
  })

  it('matches printed serif/sans placement across 4-col Ranking, vocab-columns, Q1-4 stems vs directives, Q54 topic, and chalkboard', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'serif-parity-p1',
          pageOrder: 1,
          pageLabel: '18',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'sp-rank4',
              kind: 'cue-table',
              payload: {
                caption: 'Ranking 20 (06~07)',
                headers: ['순위', '문법', '문법의 의미와 기능', '예문'],
                rows: [
                  { lineId: 'r1', cells: ['06', '-(으)ㄴ 적이 있다.', '경험: 시간', '어렸을 때 부산에서 산 적이 있다.'] },
                ],
              },
            },
            {
              blockId: 'sp-vcols',
              kind: 'cue-table',
              payload: {
                layout: 'vocab-columns',
                headers: ['찬성 표현', '반대 표현'],
                rows: [{ lineId: 'v1', cells: ['찬성하다 = 동의하다', '반대하다 = 반박하다'] }],
              },
            },
            {
              blockId: 'sp-choice',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'sp-q1',
                    sourceLabel: '1',
                    prompt: '운동장에서 ({{blank}}) 친구와 부딪혀서 넘어졌다.',
                    options: [
                      { optionId: 'sp-q1-o1', label: '① 축구할수록' },
                      { optionId: 'sp-q1-o2', label: '② 축구하다가' },
                    ],
                    correctOptionIds: ['sp-q1-o2'],
                  },
                  {
                    itemId: 'sp-q47',
                    sourceLabel: '47',
                    prompt: '위 글의 내용과 같은 것을 고르십시오.',
                    options: [
                      { optionId: 'sp-q47-o1', label: '① 내용 A' },
                      { optionId: 'sp-q47-o2', label: '② 내용 B' },
                    ],
                    correctOptionIds: ['sp-q47-o1'],
                  },
                ],
              },
            },
            {
              blockId: 'sp-w54',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [
                  {
                    itemId: 'sp-w54-i1',
                    sourceLabel: '54',
                    prompt:
                      '다음을 주제로 하여 자신의 생각을 600~700자로 글을 쓰시오. 단, 문제를 그대로 옮겨 쓰지 마시오. (50점)\n\n어떤 문제에 대해 여러 사람이 각각 의견을 말하면서 논의하는 것을 토론이라고 한다.\n\n● 토론은 왜 필요한가?\n● 토론을 잘하려면 어떤 준비를 해야 하는가?',
                    minChars: 600,
                    maxChars: 700,
                  },
                ],
              },
            },
            {
              blockId: 'sp-chalk',
              kind: 'artifact-card',
              payload: {
                variant: 'chalkboard-poster',
                title: '회원 모집',
                lines: [{ lineId: 'sp-ch-l1', text: '여러분은 우리 차에 대해 얼마나 알고 드십니까?' }],
              },
            },
          ],
        },
      ],
    }

    const { container } = render(
      <EbookChapterRenderer
        document={doc}
        volume={volume}
        mode="crafted"
        host={makeHost({
          showTranslation: true,
          translations: { 'line:sp-ch-l1': 'Các bạn biết bao nhiêu về trà của chúng tôi?' },
        })}
      />,
    )

    const rankCells = [...container.querySelectorAll('[data-block="sp-rank4"] tbody td')]
    expect(rankCells).toHaveLength(4)
    expect(rankCells[2]?.className).not.toContain('tr-serif')
    expect(rankCells[3]?.className).toContain('tr-serif')

    const vcolCells = [...container.querySelectorAll('[data-block="sp-vcols"] .tr-vocab-cols-cell')]
    expect(vcolCells.every((td) => td.className.includes('tr-serif'))).toBe(true)

    const stems = [...container.querySelectorAll('[data-block="sp-choice"] [data-exam-stem]')]
    expect(stems.map((el) => el.getAttribute('data-exam-stem'))).toEqual(['material', 'directive'])

    const w54Directive = container.querySelector('[data-block="sp-w54"] [data-exam-stem="directive"]')
    const w54Topic = container.querySelector('[data-block="sp-w54"] [data-exam-stem="material"]')
    expect(w54Directive?.textContent).toContain('600~700자로 글을 쓰시오')
    expect(w54Topic?.textContent).toContain('토론이라고 한다')

    const chalkLines = container.querySelector('[data-block="sp-chalk"] [data-artifact-lines="paragraphs"]')
    expect(chalkLines).not.toBeNull()
    expect(chalkLines?.querySelector('p.eb-translation-line')?.textContent).toContain('Các bạn biết')
    cleanup()
  })

  it('places numbered section VI translation below Korean lead and renders clean 2x2 visual option cards', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'sec-vis-p1',
          pageOrder: 1,
          pageLabel: '49',
          pageKind: 'exercise',
          blocks: [
            {
              blockId: 'sv-h1',
              kind: 'section-heading',
              payload: {
                level: 2,
                badge: '2',
                title: '이어질 수 있는 말(장소/상황)',
                subtitle: '▶ 듣기 [4~8]번 유형은 듣고 이어질 수 있는 말을 고르는 문항이다.',
              },
            },
            {
              blockId: 'sv-pic-q1',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                prompt: '[1~2] 다음을 듣고 알맞은 그림을 고르십시오. (각 2점)',
                items: [
                  {
                    itemId: 'sv-pic-i1',
                    sourceLabel: '1',
                    options: [
                      { optionId: 'o1', label: '①', assetId: 'pic-1' },
                      { optionId: 'o2', label: '②', assetId: 'pic-2' },
                      { optionId: 'o3', label: '③', assetId: 'pic-3' },
                      { optionId: 'o4', label: '④', assetId: 'pic-4' },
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
        volume={volume}
        mode="crafted"
        host={makeHost({
          showTranslation: true,
          translations: {
            'block:sv-h1': 'Câu có thể nói tiếp. Dạng câu Nghe 4–8 yêu cầu nghe rồi chọn câu nối tiếp.',
          },
          answers: {
            'sv-pic-q1:sv-pic-i1': {
              value: { kind: 'choice', optionIds: ['o1'] },
              checked: false,
              exerciseVersion: 1,
            },
          },
        })}
      />,
    )

    const sec = container.querySelector('[data-section-variant="numbered"]')!
    const titleRow = sec.querySelector('.tr-section-title')!
    const lead = sec.querySelector('.tr-lead')!
    const vi = sec.querySelector('.tr-heading-vi')!
    expect(titleRow.contains(vi)).toBe(false)
    expect(lead.compareDocumentPosition(vi) & Node.DOCUMENT_POSITION_FOLLOWING).toBeGreaterThan(0)

    const grid = container.querySelector('[data-choice-layout="image-grid"]')!
    expect(grid.className).toContain('grid-cols-2')
    expect(grid.className).toContain('has-[[data-chart-option]]:grid-cols-1')
    const selectedCard = container.querySelector('.tr-visual-option.eb-choice-selected')!
    expect(selectedCard.querySelector('.tr-visual-check')).not.toBeNull()
    expect(
      selectedCard.querySelector('[data-tr-visual-frame]')!.contains(selectedCard.querySelector('[data-tr-visual-badge]')!),
    ).toBe(false)
    cleanup()
  })

  it('pairs headerless listening dialogue inside exam question frame and supports controlled showStudyGuide without per-page toolbar', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'dlg-ctrl-p1',
          pageOrder: 1,
          pageLabel: '64',
          pageKind: 'exercise',
          studyGuideMode: 'worked-example',
          blocks: [
            {
              blockId: 'dc-dlg-11',
              kind: 'dialogue',
              payload: {
                speakers: [
                  { speakerId: 'm', name: '남자' },
                  { speakerId: 'f', name: '여자' },
                ],
                lines: [
                  { lineId: 'dc-l1', speakerId: 'm', text: '누나, 벽시계가 안 가는 것 같은데.' },
                  { lineId: 'dc-l2', speakerId: 'f', text: '내가 찾아올 테니까 너는 시계 좀 내려 줘.' },
                ],
              },
            },
            {
              blockId: 'dc-ex-11',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'dc-i11',
                    sourceLabel: '11',
                    options: [
                      { optionId: 'o1', label: '① 건전지를 가지러 간다.' },
                      { optionId: 'o2', label: '② 현재 시간을 확인한다.' },
                    ],
                    correctOptionIds: ['o1'],
                  },
                ],
              },
            },
            {
              blockId: 'dc-note-11',
              kind: 'page-note',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: '11. 정답은 ①번' },
            },
          ],
        },
        {
          pageId: 'dlg-ctrl-p2',
          pageOrder: 2,
          pageLabel: '65',
          pageKind: 'exercise',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'dc-ex-after',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'dc-iafter',
                    sourceLabel: '1',
                    options: [
                      { optionId: 'a1', label: '① 보기 1' },
                      { optionId: 'a2', label: '② 보기 2' },
                    ],
                    correctOptionIds: ['a1'],
                  },
                ],
              },
            },
            {
              blockId: 'dc-note-after',
              kind: 'page-note',
              region: 'right-col',
              payload: { tone: 'info', title: '해설', body: 'SECRET_AFTER_CHECK_BODY' },
            },
          ],
        },
      ],
    }

    const { container: shown } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="crafted" showStudyGuide={true} host={makeHost()} />,
    )
    expect(shown.querySelector('[data-study-guide-toolbar]')).toBeNull()
    const ex11 = shown.querySelector('[data-block="dc-ex-11"]')!
    expect(ex11.querySelector('[data-item-materials] [data-block="dc-dlg-11"]')).not.toBeNull()
    expect(shown.querySelector('[data-page-id="dlg-ctrl-p1"]')?.textContent).toContain('11. 정답은 ①번')
    expect(shown.querySelector('[data-page-id="dlg-ctrl-p2"]')?.textContent).not.toContain('SECRET_AFTER_CHECK_BODY')
    cleanup()

    const { container: hidden } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="crafted" showStudyGuide={false} host={makeHost()} />,
    )
    expect(hidden.querySelector('[data-study-guide-toolbar]')).toBeNull()
    expect(hidden.querySelector('[data-page-id="dlg-ctrl-p1"] [data-study-guide]')?.getAttribute('data-study-guide')).toBe('hidden')
    expect(hidden.querySelector('[data-page-id="dlg-ctrl-p1"]')?.textContent).not.toContain('11. 정답은 ①번')
    cleanup()
  })

  it('unlocks single-item 해설 and listening transcripts individually on partial after-check while keeping unchecked items and shared blocks fail-closed with progress hints', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'u03-p81-sim',
          pageOrder: 1,
          pageLabel: '81',
          pageKind: 'exercise',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'ex-5',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [1, 2, 3, 4, 5].map((n) => ({
                  itemId: `i${String(n)}`,
                  sourceLabel: String(n),
                  options: [
                    { optionId: `o${String(n)}a`, label: '① 보기 A' },
                    { optionId: `o${String(n)}b`, label: '② 보기 B' },
                  ],
                  correctOptionIds: [`o${String(n)}a`],
                })),
              },
            },
            ...[1, 2, 3, 4, 5].map((n) => ({
              blockId: `ex-5-n${String(n)}`,
              kind: 'page-note' as const,
              region: 'right-col' as const,
              payload: {
                tone: 'info' as const,
                title: '해설',
                body: `${String(n)}. 정답은 ①번\nSECRET_NOTE_Q${String(n)}`,
              },
            })),
            ...[1, 2, 3, 4, 5].map((n) => ({
              blockId: `ex-5-tr${String(n)}`,
              kind: 'custom' as const,
              payload: {
                customTypeId: TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
                payloadVersion: 1,
                fallbackText: '채점 후 확인',
                data: {
                  title: `${String(n)}번 뉴스 대본`,
                  speakers: [{ speakerId: 's', name: '남자' }],
                  lines: [{ lineId: `tr-l${String(n)}`, speakerId: 's', text: `SECRET_SCRIPT_Q${String(n)}` }],
                },
              },
            })),
            {
              blockId: 'ex-5-shared-tr',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
                payloadVersion: 1,
                fallbackText: '채점 후 확인',
                data: {
                  title: '[1~5] 전체 대본',
                  speakers: [{ speakerId: 's', name: '남자' }],
                  lines: [{ lineId: 'tr-shared-l1', speakerId: 's', text: 'SECRET_SHARED_SCRIPT' }],
                },
              },
            },
          ],
        },
      ],
    }

    const hostWithQ5Checked = makeHost({
      answers: {
        'ex-5:i5': {
          value: { kind: 'choice', optionIds: ['o5a'] },
          checked: true,
          exerciseVersion: 1,
        },
      },
    })

    const { container } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="crafted" host={hostWithQ5Checked} />,
    )

    expect(container.textContent).toContain('SECRET_NOTE_Q5')
    expect(container.textContent).toContain('SECRET_SCRIPT_Q5')
    for (const n of [1, 2, 3, 4]) {
      expect(container.textContent).not.toContain(`SECRET_NOTE_Q${String(n)}`)
      expect(container.textContent).not.toContain(`SECRET_SCRIPT_Q${String(n)}`)
    }
    expect(container.textContent).not.toContain('SECRET_SHARED_SCRIPT')
    expect(container.textContent).toContain('Checked 1/5 — complete the remaining 4')
    expect(container.textContent).toContain('Complete question 1 and select Check')
    cleanup()
  })

  it('unlocks unlinked positional listening-transcript immediately when its preceding exercise block is checked while keeping later blocks locked (u08-p143)', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'u08-p143',
          pageOrder: 1,
          pageLabel: '143',
          pageKind: 'exam-page',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'ex-q12',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [
                  {
                    itemId: 'i12',
                    sourceLabel: '12',
                    options: [
                      { optionId: 'o12a', label: '① 보기 A' },
                      { optionId: 'o12d', label: '④ 손님에게 안쪽 자리를 안내한다.' },
                    ],
                    correctOptionIds: ['o12d'],
                  },
                ],
              },
            },
            {
              blockId: 'ex-q12-n12',
              kind: 'page-note',
              region: 'right-col',
              payload: {
                tone: 'info',
                title: '해설',
                body: '12. 정답은 ④번\nSECRET_NOTE_Q12',
              },
            },
            {
              blockId: 'ex-q12-tr',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
                payloadVersion: 1,
                fallbackText: '채점 후 확인',
                data: {
                  title: '[듣기 12] 듣기 대본 (CD1 TRACK 21)',
                  speakers: [{ speakerId: 'm', name: '남자' }],
                  lines: [{ lineId: 'q12-l1', speakerId: 'm', text: 'SECRET_SCRIPT_Q12' }],
                },
              },
            },
            {
              blockId: 'ex-q13-14',
              kind: 'exercise-choice',
              exerciseVersion: 1,
              payload: {
                items: [13, 14].map((n) => ({
                  itemId: `i${String(n)}`,
                  sourceLabel: String(n),
                  options: [
                    { optionId: `o${String(n)}a`, label: '① 보기 A' },
                    { optionId: `o${String(n)}b`, label: '② 보기 B' },
                  ],
                  correctOptionIds: [`o${String(n)}a`],
                })),
              },
            },
            ...[13, 14].map((n) => ({
              blockId: `ex-q13-14-n${String(n)}`,
              kind: 'page-note' as const,
              region: 'right-col' as const,
              payload: {
                tone: 'info' as const,
                title: '해설',
                body: `${String(n)}. 정답은 ①번\nSECRET_NOTE_Q${String(n)}`,
              },
            })),
            {
              blockId: 'ex-q13-14-tr',
              kind: 'custom',
              payload: {
                customTypeId: TOPIK_LISTENING_TRANSCRIPT_TYPE_ID,
                payloadVersion: 1,
                fallbackText: '채점 후 확인',
                data: {
                  title: '[듣기 13~14] 듣기 대본 (CD1 TRACK 22)',
                  speakers: [{ speakerId: 'w', name: '여자' }],
                  lines: [{ lineId: 'q13-l1', speakerId: 'w', text: 'SECRET_SCRIPT_Q13_14' }],
                },
              },
            },
          ],
        },
      ],
    }

    const hostWithQ12Checked = makeHost({
      answers: {
        'ex-q12:i12': {
          value: { kind: 'choice', optionIds: ['o12d'] },
          checked: true,
          exerciseVersion: 1,
        },
      },
    })

    for (const mode of ['crafted', 'reading'] as const) {
      const { container } = render(
        <EbookChapterRenderer document={doc} volume={volume} mode={mode} host={hostWithQ12Checked} />,
      )
      expect(container.textContent).toContain('SECRET_NOTE_Q12')
      expect(container.textContent).toContain('SECRET_SCRIPT_Q12')
      const q12TrBlock = container.querySelector('[data-block="ex-q12-tr"]')
      expect(q12TrBlock?.getAttribute('data-study-guide-block')).toBe('visible')
      expect(q12TrBlock?.querySelector('[data-study-guide-masked="true"]')).toBeNull()

      expect(container.textContent).not.toContain('SECRET_NOTE_Q13')
      expect(container.textContent).not.toContain('SECRET_NOTE_Q14')
      expect(container.textContent).not.toContain('SECRET_SCRIPT_Q13_14')
      const q13TrBlock = container.querySelector('[data-block="ex-q13-14-tr"]')
      expect(q13TrBlock?.getAttribute('data-study-guide-block')).toBe('hidden')
      expect(q13TrBlock?.querySelector('[data-study-guide-masked="true"]')).not.toBeNull()
      cleanup()
    }
  })

  it('uses compact 2-row textarea for Q51/52 short writes while keeping taller textareas for limited/essay writes', async () => {
    const volume = await loadVolumeDefinition('topik/topik-2-recipe')
    expect(volume).not.toBeNull()

    const doc: EbookChapterDocument = {
      schemaVersion: 1,
      templateKey: 'topik/topik-2-recipe',
      direction: 'ltr',
      chapterAccent: 'primary',
      pages: [
        {
          pageId: 'u08-p145-sim',
          pageOrder: 1,
          pageLabel: '145',
          pageKind: 'exam-page',
          studyGuideMode: 'after-check',
          blocks: [
            {
              blockId: 'w51',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                items: [
                  { itemId: 'i1', sourceLabel: '51 ㉠', sampleAnswer: '참가하려고 합니다' },
                ],
              },
            },
            {
              blockId: 'w-limited',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                items: [
                  { itemId: 'i1', sourceLabel: '53', minChars: 200, maxChars: 300, sampleAnswer: '모범 답안' },
                ],
              },
            },
            {
              blockId: 'w53',
              kind: 'exercise-write',
              exerciseVersion: 1,
              payload: {
                surface: 'notebook',
                items: [
                  { itemId: 'i1', sourceLabel: '53', minChars: 200, maxChars: 300, sampleAnswer: '모범 답안' },
                ],
              },
            },
          ],
        },
      ],
    }

    const { container: crafted } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="crafted" host={makeHost()} />,
    )
    const q51Crafted = crafted.querySelector('[data-block="w51"] textarea')
    const limitedCrafted = crafted.querySelector('[data-block="w-limited"] textarea')
    const q53Crafted = crafted.querySelector('[data-block="w53"] textarea')
    expect(q51Crafted?.getAttribute('rows')).toBe('2')
    expect(q51Crafted?.className).toContain('min-h-16')
    expect(limitedCrafted?.getAttribute('rows')).toBe('3')
    expect(limitedCrafted?.className).toContain('min-h-24')
    expect(q53Crafted?.getAttribute('rows')).toBe('3')
    cleanup()

    const { container: reading } = render(
      <EbookChapterRenderer document={doc} volume={volume} mode="reading" host={makeHost()} />,
    )
    const q51Reading = reading.querySelector('[data-block="w51"] textarea')
    expect(q51Reading?.getAttribute('rows')).toBe('2')
    expect(q51Reading?.className).toContain('min-h-16')
    cleanup()
  })
})
