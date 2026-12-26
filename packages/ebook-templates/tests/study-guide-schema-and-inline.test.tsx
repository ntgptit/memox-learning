import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import {
  TOPIK_RECIPE_SHOWCASE_DOCUMENT,
  TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI,
} from '../fixtures/topik-recipe-showcase.ts'
import { EBOOK_HOST_MESSAGE_KEYS } from '../src/core/host/runtime-host.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../src/core/primitives/book-inline-text.tsx'
import {
  checkTranslationKeyCoverage,
  ebookChapterDocumentSchema,
  extractGradableItems,
  findUnexpectedLocalizedText,
  gradeExerciseBlock,
  migrateEbookDocument,
  textHasEvidenceMarkup,
  translationKey,
} from '../src/core/schema/index.ts'
import { explanationLines } from '../src/series/topik/model/recipe-lines.ts'
import { darkBlock } from './support/palette.ts'

function baseDoc(pageOverrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    templateKey: 'topik/topik-2-recipe',
    pages: [
      {
        pageId: 'p1',
        pageOrder: 1,
        pageLabel: '127',
        pageKind: 'practice',
        blocks: [
          {
            kind: 'chart',
            blockId: 'c1',
            fallbackText: '직업 선택의 기준 원그래프',
            payload: {
              chartType: 'pie',
              title: '직업 선택의 기준',
              unit: '%',
              captionBadge: '미혼 남녀 대상',
              categories: [
                { categoryId: 'dev', label: '개인의 발전' },
                { categoryId: 'pay', label: '월급' },
                { categoryId: 'fit', label: '적성' },
                { categoryId: 'cond', label: '근무 조건' },
              ],
              series: [{ seriesId: 's1', label: '비율', values: [7, 12, 13, 48] }],
            },
          },
          {
            kind: 'exercise-choice',
            blockId: 'ex1',
            exerciseVersion: 1,
            payload: {
              items: [
                {
                  itemId: 'q1:part-a',
                  choiceLayout: 'stack',
                  sourceCitation: 'TOPIK Ⅱ 〈52회 읽기 10번〉',
                  materialBlockIds: ['c1'],
                  options: [
                    { optionId: 'o1:choice-1', label: '직업의 안정성을 중요하게 생각하는 사람이 가장 적다.' },
                    { optionId: 'o2:choice-2', label: '월급과 적성을 중요하게 생각하는 사람의 비율이 같다.' },
                    { optionId: 'o3:choice-3', label: '개인의 발전보다 월급을 중요하게 생각하는 사람이 더 많다.' },
                    { optionId: 'o4:choice-4', label: '근무 조건을 중요하게 생각하는 사람이 전체의 반을 넘는다.' },
                  ],
                  correctOptionIds: ['o3:choice-3'],
                },
              ],
            },
          },
          {
            kind: 'reading-passage',
            blockId: 'rp1',
            payload: {
              paragraphs: [
                {
                  lineId: 'l1',
                  text: '@A비밀번호는 초기에는 숫자 네 개면 충분했다. [[ev-b|==b:보안 강화를 위해==]] 특수 문자를 넣어야 한다.',
                },
              ],
            },
          },
          {
            kind: 'exercise-write',
            blockId: 'w1',
            exerciseVersion: 1,
            payload: {
              surface: 'notebook',
              items: [
                {
                  itemId: 'w1-q1',
                  minChars: 200,
                  maxChars: 300,
                  sampleAnswer: '[[w-org|(결혼문화연구소)]]에서 조사하였다.',
                  displayModelInGrid: true,
                  sourceCitation: 'TOPIK Ⅱ 〈60회 쓰기 53번〉',
                },
              ],
            },
          },
          {
            kind: 'page-note',
            blockId: 'n1',
            region: 'right-col',
            payload: {
              tone: 'info',
              continuation: true,
              body: '정답은 ③번\n❸ 60대 < 40대 정답',
            },
          },
        ],
        ...pageOverrides,
      },
    ],
  }
}

describe('study-guide schema extensions', () => {
  it('accepts studyGuideMode, evidenceLinks (including colon IDs and grouped targets), sourceCitation, choiceLayout, captionBadge, displayModelInGrid and continuation', () => {
    const doc = baseDoc({
      studyGuideMode: 'worked-example',
      evidenceLinks: [
        {
          linkId: 'lnk-1',
          fromAnchor: 'option:q1:part-a:o1:choice-1',
          toAnchors: ['chart:c1:dev'],
          side: 'left',
          verdict: 'incorrect',
          label: '(X)',
          targetSummary: '개인의 발전 7%',
        },
        {
          linkId: 'lnk-2',
          fromAnchor: 'option:q1:part-a:o2:choice-2',
          toAnchors: ['chart:c1:pay', 'chart:c1:fit'],
          side: 'left',
          verdict: 'incorrect',
          label: '(X)',
        },
        {
          linkId: 'lnk-4',
          fromAnchor: 'option-end:q1:part-a:o4:choice-4',
          toAnchors: ['chart:c1:cond'],
          side: 'right',
          verdict: 'incorrect',
          label: '(X)',
        },
        {
          linkId: 'lnk-w',
          fromAnchor: 'inline:w-org',
          toAnchors: ['inline:ev-b'],
          side: 'top',
          tone: 'writing',
        },
      ],
    })

    const parsed = ebookChapterDocumentSchema.safeParse(doc)
    expect(parsed.success ? [] : parsed.error.issues).toEqual([])
    if (!parsed.success) return
    expect(parsed.data.pages[0]?.studyGuideMode).toBe('worked-example')
    expect(parsed.data.pages[0]?.evidenceLinks).toHaveLength(4)
  })

  it('rejects dangling evidenceLinks, duplicate linkId, > 20 links, and embedded option chart anchors', () => {
    const dangling = ebookChapterDocumentSchema.safeParse(
      baseDoc({
        evidenceLinks: [
          {
            linkId: 'bad-1',
            fromAnchor: 'option:q1:part-a:o1:choice-1',
            toAnchors: ['chart:c1:nonexistent'],
          },
        ],
      }),
    )
    expect(dangling.success).toBe(false)

    const dup = ebookChapterDocumentSchema.safeParse(
      baseDoc({
        evidenceLinks: [
          { linkId: 'dup-1', fromAnchor: 'option:q1:part-a:o1:choice-1', toAnchors: ['chart:c1:dev'] },
          { linkId: 'dup-1', fromAnchor: 'option:q1:part-a:o2:choice-2', toAnchors: ['chart:c1:pay'] },
        ],
      }),
    )
    expect(dup.success).toBe(false)

    const tooMany = ebookChapterDocumentSchema.safeParse(
      baseDoc({
        evidenceLinks: Array.from({ length: 21 }, (_, idx) => ({
          linkId: `lnk-${String(idx + 1)}`,
          fromAnchor: 'option:q1:part-a:o1:choice-1',
          toAnchors: ['chart:c1:dev'],
        })),
      }),
    )
    expect(tooMany.success).toBe(false)
  })

  it('prunes dangling evidenceLinks and unknown studyGuideMode when migrateEbookDocument tolerates unknown blocks', () => {
    const raw = baseDoc({
      studyGuideMode: 'future-mode-v9',
      evidenceLinks: [
        { linkId: 'keep-1', fromAnchor: 'inline:w-org', toAnchors: ['inline:ev-b'], side: 'top' },
        { linkId: 'drop-1', fromAnchor: 'option:q1:part-a:o1:choice-1', toAnchors: ['chart:c1:dev'], side: 'left' },
      ],
    })
    const pages = raw.pages as Array<{ blocks: Array<Record<string, unknown>> }>
    pages[0]!.blocks[0] = { kind: 'future-widget', blockId: 'c1', payload: {} }
    const exPayload = pages[0]!.blocks[1]!.payload as { items: Array<Record<string, unknown>> }
    delete exPayload.items[0]!.materialBlockIds

    const migrated = migrateEbookDocument(raw, { tolerateUnknownBlocks: true })
    expect(migrated.ok ? [] : migrated).toEqual([])
    if (!migrated.ok) return
    expect(migrated.document.pages[0]?.studyGuideMode).toBeUndefined()
    expect(migrated.document.pages[0]?.evidenceLinks?.map((link) => link.linkId)).toEqual(['keep-1'])
  })

  it('supports chart captionBadge translation key and study-guide host message keys', () => {
    expect(translationKey.chartCaptionBadge('c1')).toBe('chartCaptionBadge:c1')
    expect(EBOOK_HOST_MESSAGE_KEYS).toContain('ebook.studyGuide.hide')
    expect(EBOOK_HOST_MESSAGE_KEYS).toContain('ebook.studyGuide.show')
    expect(EBOOK_HOST_MESSAGE_KEYS).toContain('ebook.studyGuide.hiddenHint')
  })

  it('validates TOPIK_RECIPE_SHOWCASE_DOCUMENT strictly with zero language-purity or translation coverage issues', () => {
    const parsed = ebookChapterDocumentSchema.safeParse(TOPIK_RECIPE_SHOWCASE_DOCUMENT)
    expect(parsed.success ? [] : parsed.error.issues).toEqual([])
    expect(findUnexpectedLocalizedText(TOPIK_RECIPE_SHOWCASE_DOCUMENT)).toEqual([])
    const coverage = checkTranslationKeyCoverage(TOPIK_RECIPE_SHOWCASE_DOCUMENT, TOPIK_RECIPE_SHOWCASE_TRANSLATIONS_VI)
    expect(coverage.malformed).toEqual([])
    expect(coverage.unexpected).toEqual([])
    expect(coverage.missing).toEqual([])
  })
})

describe('recursive inline evidence parser', () => {
  it('renders ==evidence==, multi-tone ==a/b/c:==, @A/@B/@C badges, Unicode 🅐🅑🅒, and [[id|text]] with inline: prefix', () => {
    const html = renderToStaticMarkup(
      <span>
        {renderInlineEmphasis(
          '@A비밀번호는 ==a:숫자 네 개==였고 @B[[ev-b|==b:특수 문자까지==]] 넣는다. ==c:기업도 투자== ==중요한 근거== 🅒끝',
        )}
      </span>,
    )
    expect(html).toContain('data-evidence-badge="a"')
    expect(html).toContain('data-evidence="a"')
    expect(html).toContain('data-evidence-badge="b"')
    expect(html).toContain('data-evidence-anchor="inline:ev-b"')
    expect(html).toContain('data-evidence="b"')
    expect(html).toContain('data-evidence="c"')
    expect(html).toContain('data-evidence="default"')
    expect(html).toContain('data-evidence-badge="c"')
  })

  it('supports nested emphasis and avoids collisions with single =, time colons, emails, and English @words', () => {
    const html = renderToStaticMarkup(
      <span>
        {renderInlineEmphasis('증가하다 = 늘다 | ==시간: 10시== | user@ABC.com | @App | **==강조==** | ==b:[[anc1|중첩]]== | [[unclosed')}
      </span>,
    )
    expect(html).toContain('증가하다 = 늘다')
    expect(html).toContain('data-evidence="default" class="eb-ev-mark">시간: 10시</mark>')
    expect(html).toContain('user@ABC.com')
    expect(html).toContain('@App')
    expect(html).not.toContain('data-evidence-badge=')
    expect(html).toContain('<strong class="eb-text-bold font-bold"><mark data-evidence="default" class="eb-ev-mark">강조</mark></strong>')
    expect(html).toContain('data-evidence-anchor="inline:anc1"')
    expect(html).toContain('[[unclosed')
  })

  it('strips all new syntax cleanly and collapses redundant spaces left by badges', () => {
    expect(stripInlineEmphasis('@A 비밀번호는 [[ev1|==b:특수 문자==]]와 @B **굵게**이다.')).toBe(
      '비밀번호는 특수 문자와 굵게이다.',
    )
    expect(stripInlineEmphasis('user@ABC.com 및 증가하다 = 늘다')).toBe('user@ABC.com 및 증가하다 = 늘다')
  })

  it('supports {{blank}} and {{blank:label}} tokens, rejects Hangul email false positives, and stays linear and stack-safe under adversarial nesting', () => {
    const html = renderToStaticMarkup(
      <span>{renderInlineEmphasis('({{blank}}) 및 ({{blank:㉠}}) 그리고 한@B.com 과 선택지 @A.')}</span>,
    )
    expect(html).toContain('data-inline-blank=""')
    expect(html).toContain('data-inline-blank="㉠"')
    expect(html).toContain('한@B.com')
    expect(html).toContain('data-evidence-badge="a"')
    expect(stripInlineEmphasis('({{blank}}) ({{blank:㉠}}) 한@B.com')).toBe('(   ) ( ㉠ ) 한@B.com')
    expect(textHasEvidenceMarkup('한@B.com')).toBe(false)
    expect(textHasEvidenceMarkup('선택지 @A.')).toBe(true)

    const deepNested = `${'[[a|'.repeat(8000)}한${']]'.repeat(8000)}`
    expect(() => stripInlineEmphasis(deepNested)).not.toThrow()

    const start = performance.now()
    const unclosed = '[[a|'.repeat(8000)
    expect(stripInlineEmphasis(unclosed)).toBe(unclosed)
    const unclosedBlank = '{{blank:'.repeat(32000)
    expect(stripInlineEmphasis(unclosedBlank)).toBe(unclosedBlank)
    expect(performance.now() - start).toBeLessThan(100)
  })
})

describe('strict schema, migrator hardening, grading cleanup, and dark-mode chart luminance', () => {
  it('rejects unknown page keys like studyGuideMod, empty anchors, duplicate inline anchor IDs, and chart label anchors', () => {
    expect(ebookChapterDocumentSchema.safeParse(baseDoc({ studyGuideMod: 'after-check' })).success).toBe(false)

    const dupDoc = baseDoc({
      blocks: [
        {
          kind: 'reading-passage',
          blockId: 'rp-dup',
          payload: { paragraphs: [{ lineId: 'l1', text: '[[dup|하나]] [[dup|둘]]' }] },
        },
      ],
    })
    expect(ebookChapterDocumentSchema.safeParse(dupDoc).success).toBe(false)

    const emptyAnchorDoc = baseDoc({
      evidenceLinks: [{ linkId: 'lnk-e', fromAnchor: 'inline:empty', toAnchors: ['inline:ok'] }],
      blocks: [
        {
          kind: 'reading-passage',
          blockId: 'rp-empty',
          payload: { paragraphs: [{ lineId: 'l1', text: '[[empty|   ]] [[ok|본문]]' }] },
        },
      ],
    })
    expect(ebookChapterDocumentSchema.safeParse(emptyAnchorDoc).success).toBe(false)

    const chartLabelAnchorDoc = baseDoc({
      evidenceLinks: [{ linkId: 'lnk-c', fromAnchor: 'inline:cat-inline', toAnchors: ['chart:c1:a'] }],
      blocks: [
        {
          kind: 'chart',
          blockId: 'c1',
          fallbackText: '차트',
          payload: {
            chartType: 'bar-vertical',
            categories: [{ categoryId: 'a', label: '[[cat-inline|20대]]' }],
            series: [{ seriesId: 's1', label: '비율', values: [40] }],
          },
        },
      ],
    })
    expect(ebookChapterDocumentSchema.safeParse(chartLabelAnchorDoc).success).toBe(false)

    const objectLinksDoc = baseDoc({ evidenceLinks: { bad: true }, studyGuideMod: 'after-check' })
    const migrated = migrateEbookDocument(objectLinksDoc, { tolerateUnknownBlocks: true })
    expect(migrated.ok).toBe(true)
    if (migrated.ok) {
      expect(migrated.document.pages[0]?.evidenceLinks).toBeUndefined()
    }

    const collidingOptionBlocks = [
      {
        kind: 'exercise-choice',
        blockId: 'ex-col',
        exerciseVersion: 1,
        payload: {
          items: [
            {
              itemId: 'a:b',
              options: [
                { optionId: 'c', label: '① 하나' },
                { optionId: 'd', label: '② 둘' },
              ],
              correctOptionIds: ['c'],
            },
            {
              itemId: 'a',
              options: [
                { optionId: 'b:c', label: '① 셋' },
                { optionId: 'e', label: '② 넷' },
              ],
              correctOptionIds: ['b:c'],
            },
          ],
        },
      },
    ]
    expect(ebookChapterDocumentSchema.safeParse(baseDoc({ blocks: collidingOptionBlocks })).success).toBe(true)
    const collidingLinkedDoc = baseDoc({
      blocks: collidingOptionBlocks,
      evidenceLinks: [{ linkId: 'lnk-col', fromAnchor: 'option:a:b:c', toAnchors: ['option:a:e'] }],
    })
    expect(ebookChapterDocumentSchema.safeParse(collidingLinkedDoc).success).toBe(false)
    const migratedColliding = migrateEbookDocument(collidingLinkedDoc, { tolerateUnknownBlocks: true })
    expect(migratedColliding.ok).toBe(true)
    if (migratedColliding.ok) {
      expect(migratedColliding.document.pages[0]?.evidenceLinks).toEqual([])
    }
  })

  it('strips inline evidence anchors from acceptedAnswers during grading and from extracted referenceAnswer', () => {
    const fillBlock = {
      kind: 'exercise-fill' as const,
      blockId: 'ef-1',
      exerciseVersion: 1,
      payload: {
        items: [
          {
            itemId: 'fi-1',
            promptBefore: '답:',
            acceptedAnswers: ['[[x|한]]'],
          },
        ],
      },
    }
    const graded = gradeExerciseBlock(fillBlock, { 'fi-1': { kind: 'text', value: '한' } })
    expect(graded.correctCount).toBe(1)
    expect(extractGradableItems(fillBlock)[0]?.referenceAnswer).toEqual({ kind: 'text', value: '한' })

    const writeBlock = {
      kind: 'exercise-write' as const,
      blockId: 'ew-1',
      exerciseVersion: 1,
      payload: {
        items: [{ itemId: 'wi-1', sampleAnswer: '[[x|한국]] ==어==' }],
      },
    }
    expect(extractGradableItems(writeBlock)[0]?.referenceAnswer).toEqual({ kind: 'text', value: '한국 어' })
  })

  it('preserves dark-to-light brightness ordering of monochrome bar and pie chart series across light and dark themes', () => {
    const cssPath = resolve(process.cwd(), 'src/volumes/topik/topik-2-recipe/styles/palette.css')
    const css = readFileSync(cssPath, 'utf8')
    const luminance = (hex: string): number => {
      const n = Number.parseInt(hex.slice(1), 16)
      const r = (n >> 16) & 255
      const g = (n >> 8) & 255
      const b = n & 255
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const readBlock = (selector: string) => {
      const start = css.indexOf(selector)
      expect(start).toBeGreaterThanOrEqual(0)
      const end = css.indexOf('}', start)
      return css.slice(start, end)
    }
    const tokenHex = (block: string, token: string): string => {
      const match = new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`).exec(block)
      expect(match?.[1]).toBeDefined()
      return match![1]!
    }

    for (const selector of ['[data-book="topik/topik-2-recipe"] {', `${darkBlock('[data-book="topik/topik-2-recipe"]')} {`]) {
      const block = readBlock(selector)
      expect(luminance(tokenHex(block, '--eb-chart-print-bar-2'))).toBeGreaterThan(luminance(tokenHex(block, '--eb-chart-print-bar-1')))
      expect(luminance(tokenHex(block, '--eb-chart-print-bar-3'))).toBeGreaterThan(luminance(tokenHex(block, '--eb-chart-print-bar-1')))
      expect(luminance(tokenHex(block, '--eb-chart-print-bar-1'))).toBeGreaterThan(luminance(tokenHex(block, '--eb-chart-print-bar-4')))
      const pies = [1, 2, 3, 4, 5, 6].map((i) => luminance(tokenHex(block, `--eb-chart-print-pie-${String(i)}`)))
      for (let i = 1; i < pies.length; i += 1) {
        expect(pies[i]!).toBeGreaterThan(pies[i - 1]!)
      }
    }
  })
})

describe('explanationLines print breakdown for ❸', () => {
  it('splits ❸ 60대 < 40대 정답 so only ❸ and 정답 are highlighted while the middle stays normal ink', () => {
    const lines = explanationLines('정답은 ③번\n① 20대 < 60대\n❸ 60대 < 40대 정답\n❸ 정답')
    expect(lines[0]).toEqual({ kind: 'answer', lead: '정답은 ', text: '③번', rest: '' })
    expect(lines[1]).toEqual({ kind: 'text', text: '① 20대 < 60대' })
    expect(lines[2]).toEqual({ kind: 'correct-option', badge: '❸', text: '60대 < 40대', tail: '정답' })
    expect(lines[3]).toEqual({ kind: 'correct-option', badge: '❸', text: '', tail: '정답' })
  })
})
