import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EbookChapterRenderer, formatDefaultEbookMessage, type EbookHostMessageKey, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import { migrateEbookDocument } from '../src/core/schema/index.ts'
import { loadVolumeDefinition } from '../src/volumes/registry.ts'

const checksUrl = pathToFileURL(resolve(dirname(fileURLToPath(import.meta.url)), '../../../tools/ebook-pipeline/compare-card-checks.mjs')).href
const { measureCompareCards } = (await import(/* @vite-ignore */ checksUrl)) as { measureCompareCards: () => { count: number; errors: string[] } }

afterEach(cleanup)

function makeHost(): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-cards', chapterId: 'ch-cards', revisionId: 'rev-cards' },
    t: (key, values) => formatDefaultEbookMessage(key as EbookHostMessageKey, values),
    controls: {
      Button: ({ children, onClick, ariaLabel }) => <button type="button" aria-label={ariaLabel} onClick={onClick}>{children}</button>,
      Input: ({ value, onChange }) => <input value={value} onChange={(e) => onChange(e.target.value)} />,
      Textarea: ({ value, onChange }) => <textarea value={value} onChange={(e) => onChange(e.target.value)} />,
    },
    resolveMediaUrl: () => null,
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

async function drawTable(payload: Record<string, unknown>) {
  const migrated = migrateEbookDocument({
    schemaVersion: 1,
    templateKey: 'korean-grammar-in-use/intermediate',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'grammar-page', blocks: [{ blockId: 't1', kind: 'cue-table', appearance: 'compare-table', payload }] }],
  })
  if (!migrated.ok) throw new Error(JSON.stringify(migrated))
  const volume = await loadVolumeDefinition('korean-grammar-in-use/intermediate')
  return render(<EbookChapterRenderer document={migrated.document} host={makeHost()} volume={volume!} mode="crafted" />).container
}

const say = (node: Element | null | undefined) => node?.textContent?.replace(/[\s\u2060]+/g, ' ').trim()
const cards = (root: Element) =>
  [...root.querySelectorAll('[data-kgiu-compare-stack-col]')].map((card) => ({
    head: say(card.querySelector('.kgiu-compare-stack-head')),
    entries: [...card.querySelectorAll('[data-compare-card-entry]')].map((entry) => [
      [...entry.querySelectorAll('[data-compare-criterion]')].map(say).join(' > '),
      ...[...entry.querySelectorAll('[data-compare-card-value]')].map(say),
    ]),
  }))
const row = (lineId: string, ...cells: unknown[]) => ({ lineId, cells })
const over = (text: string, rowSpan: number, colSpan = 1) => ({ text, ...(rowSpan > 1 ? { rowSpan } : {}), ...(colSpan > 1 ? { colSpan } : {}) })

const TWO_TIER = {
  headers: ['·', '·', '산', '강', '들'],
  headerCells: [{ text: '', colSpan: 2 }, '산', '강', '들'],
  rowHeader: true,
  headerColumns: 2,
  rows: [
    row('r1', over('날씨', 2), '맑음', '산1', '강1', '들1'),
    row('r2', '비', '산2', '강2', '들2'),
    row('r3', over('시간', 2), '아침', '산3', '강3', '들3'),
    row('r4', '저녁', '산4', '강4', '들4'),
  ],
}

const MERGED_VALUES = {
  headers: ['·', '산', '강', '들'],
  rowHeader: true,
  rows: [
    row('r1', '같은 점', over('모두 자연입니다', 1, 3)),
    row('r2', over('다른 점', 3), over('높습니다', 3), '깁니다', '넓습니다'),
    row('r3', over('물이나 풀이 있습니다', 1, 2)),
    row('r4', '배가 다닙니다', '소가 다닙니다'),
  ],
}

describe('compare tables on a narrow screen', () => {
  it('puts every value under the head of its printed column and under both tiers of its row', async () => {
    const root = await drawTable(TWO_TIER)
    const column = (name: string) => ({
      head: name,
      entries: [['날씨 > 맑음', `${name}1`], ['날씨 > 비', `${name}2`], ['시간 > 아침', `${name}3`], ['시간 > 저녁', `${name}4`]],
    })
    expect(cards(root)).toEqual([column('산'), column('강'), column('들')])
    expect(root.querySelector('[data-kgiu-compare-stacked]')?.getAttribute('data-compare-entry')).toBe('beside')
    expect(measureCompareCards()).toMatchObject({ errors: [] })
  })

  it('repeats a merged cell in every card it covers, and lists a cell over several rows once', async () => {
    const root = await drawTable(MERGED_VALUES)
    expect(cards(root)).toEqual([
      { head: '산', entries: [['같은 점', '모두 자연입니다'], ['다른 점', '높습니다']] },
      { head: '강', entries: [['같은 점', '모두 자연입니다'], ['다른 점', '깁니다', '물이나 풀이 있습니다', '배가 다닙니다']] },
      { head: '들', entries: [['같은 점', '모두 자연입니다'], ['다른 점', '넓습니다', '물이나 풀이 있습니다', '소가 다닙니다']] },
    ])
    expect(measureCompareCards()).toMatchObject({ errors: [] })
  })

  it('names every row a merged value covers, and shows a row-wide band in every card', async () => {
    const root = await drawTable({
      headers: ['·', '산', '강'],
      rowHeader: true,
      rows: [row('r1', over('여름', 1, 3)), row('r2', '낮', over('덥습니다', 2), '시원합니다'), row('r3', '밤', '춥습니다')],
    })
    const [mountain, river] = [...root.querySelectorAll('[data-kgiu-compare-stack-col]')]
    expect([...mountain!.querySelectorAll('[data-compare-criteria]')].map(say)).toEqual(['낮', '밤'])
    expect([...mountain!.querySelectorAll('[data-compare-card-value]')].map(say)).toEqual(['여름', '덥습니다'])
    expect([...river!.querySelectorAll('[data-compare-card-value]')].map(say)).toEqual(['여름', '시원합니다', '춥습니다'])
    expect(measureCompareCards()).toMatchObject({ errors: [] })
  })

  it('keeps a table without criteria as plain cards, with its group heads', async () => {
    const root = await drawTable({
      headers: ['산', '강', '들'],
      columnGroups: [{ label: '물이 없는 곳', span: 1 }, { label: '물이 있는 곳', span: 2 }],
      rows: [row('r1', '높다', '길다', '넓다')],
    })
    expect(cards(root).map((card) => card.head)).toEqual(['물이 없는 곳산', '물이 있는 곳강', '물이 있는 곳들'])
    expect(root.querySelector('[data-kgiu-compare-stacked] dt')).toBeNull()
    expect(measureCompareCards()).toMatchObject({ errors: [] })
  })

  it('draws the caption, the badge, the audio button and the footnote', async () => {
    const root = await drawTable({ ...MERGED_VALUES, caption: '자연 비교', badge: '참고', footnote: '* 예외가 있습니다', audioCue: { cueId: 'c1', trackKey: 'track-01', label: 'Track 01' } })
    const stack = root.querySelector('[data-kgiu-compare-stacked]')!
    expect(say(stack.querySelector('[data-compare-card-caption]'))).toContain('자연 비교')
    expect(say(stack.querySelector('[data-compare-card-caption]'))).toContain('참고')
    expect(stack.querySelector('[data-compare-card-caption] button')).not.toBeNull()
    expect(say(stack.querySelector('[data-table-footnote]'))).toBe('* 예외가 있습니다')
    expect(measureCompareCards()).toMatchObject({ errors: [] })
  })

  it('has a check that fails when a card carries the words of another column or loses its criterion', async () => {
    const root = await drawTable(TWO_TIER)
    const value = (col: number, idx: number) => root.querySelectorAll(`[data-kgiu-compare-stack-col="${String(col)}"] [data-compare-card-value]`)[idx]!
    const first = value(3, 0).textContent
    value(3, 0).textContent = value(4, 0).textContent
    expect(measureCompareCards().errors).toEqual([expect.stringContaining('cột "산", mục 1')])
    value(3, 0).textContent = first
    root.querySelector('[data-kgiu-compare-stack-col="5"] [data-compare-criterion]')!.textContent = '시간'
    expect(measureCompareCards().errors).toEqual([expect.stringContaining('tiêu chí')])
  })
})
