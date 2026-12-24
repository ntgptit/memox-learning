import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CHART_PALETTE_SIZE, chartColour, chartScale, formatChartValue } from '../src/core/blocks/chart-geometry.ts'
import { EbookChapterRenderer, type EbookRuntimeHost } from '../src/core/renderer/index.ts'
import {
  CORE_BLOCK_KINDS,
  collectEbookDocumentIds,
  diffExerciseSemantics,
  ebookBlockSchema,
  ebookChapterDocumentSchema,
  extractMediaAssetIds,
  extractTranslationKeys,
  findDuplicateItemIndexIssues,
  findUnexpectedLocalizedText,
  isExerciseBlock,
  migrateEbookDocument,
  parseTranslationKey,
  translationKey,
  type EbookBlock,
  type EbookChapterDocument,
} from '../src/core/schema/index.ts'
import { getVolumeManifest } from '../src/volumes/registry.ts'
import { BOOK456_SCHEMA_B_PAGE } from '../fixtures/korean-general-book456-schema-b.ts'
import { darkBlock } from './support/palette.ts'

afterEach(cleanup)

type ChartBlock = Extract<EbookBlock, { kind: 'chart' }>

function barChart(overrides: Partial<ChartBlock['payload']> = {}): ChartBlock {
  return {
    kind: 'chart',
    blockId: 'c1',
    fallbackText: '하루 운동 시간: 월 30분, 화 45분, 수 20분',
    payload: {
      chartType: 'bar',
      title: '하루 운동 시간',
      unit: '분',
      categories: [
        { categoryId: 'mon', label: '월' },
        { categoryId: 'tue', label: '화' },
        { categoryId: 'wed', label: '수' },
      ],
      series: [{ seriesId: 'min', label: '운동 시간', values: [30, 45, 20] }],
      sourceNote: '자료: 우리 반 조사',
      ...overrides,
    },
  }
}

function comboChart(): ChartBlock {
  return {
    kind: 'chart',
    blockId: 'c2',
    fallbackText: '도서관 이용자 수와 비율',
    payload: {
      chartType: 'bar-line',
      title: '도서관 이용 추세',
      categories: [
        { categoryId: 'y1', label: '2021' },
        { categoryId: 'y2', label: '2022' },
        { categoryId: 'y3', label: '2023' },
      ],
      series: [
        { seriesId: 'all', label: '전체 이용자', values: [375616, 362673, 334030], render: 'bar' },
        { seriesId: 'kids', label: '어린이 이용자', values: [12188, 10570, 12319], render: 'bar' },
        { seriesId: 'rate', label: '어린이 비율(%)', values: [3.2, 2.9, 3.7], render: 'line', axis: 'secondary' },
      ],
      showValues: true,
    },
  }
}

function pieChart(values = [35, 31, 20, 10, 4]): ChartBlock {
  return {
    kind: 'chart',
    blockId: 'c3',
    fallbackText: '이사 이유: 일 35%, 학교 31%, 집값 20%, 이웃 10%, 기타 4%',
    payload: {
      chartType: 'pie',
      title: '이사하는 이유',
      unit: '%',
      categories: ['work', 'school', 'price', 'neighbor', 'other'].slice(0, values.length).map((id, idx) => ({ categoryId: id, label: ['일', '학교', '집값', '이웃', '기타'][idx]! })),
      series: [{ seriesId: 'share', label: '비율', values }],
    },
  }
}

function stackedHorizontal(categoryCount: number): ChartBlock {
  const categories = Array.from({ length: categoryCount }, (_, idx) => ({ categoryId: `k${String(idx)}`, label: `나라${String(idx + 1)}` }))
  return {
    kind: 'chart',
    blockId: 'c4',
    fallbackText: '나라별 찬성 비율',
    payload: {
      chartType: 'bar-horizontal',
      title: '나라별 찬성 비율',
      unit: '%',
      stacked: true,
      categories,
      series: [
        { seriesId: 'strong', label: '매우 찬성', values: categories.map((_, idx) => 5 + idx) },
        { seriesId: 'some', label: '다소 찬성', values: categories.map((_, idx) => 10 + idx * 2) },
      ],
    },
  }
}

function docOf(...blocks: EbookBlock[]): EbookChapterDocument {
  return {
    schemaVersion: 1,
    templateKey: 'korean-general/book-5',
    pages: [{ pageId: 'p1', pageOrder: 1, pageLabel: '1', pageKind: 'culture', blocks }],
  }
}

function makeHost(overrides: Partial<EbookRuntimeHost> = {}): EbookRuntimeHost {
  return {
    sessionContext: { ebookId: 'eb-1', chapterId: 'ch-1', revisionId: 'rev-1' },
    t: (key, values) => (values ? `${key} ${Object.values(values).join(' ')}` : key),
    controls: { Button: () => null, Input: () => null, Textarea: () => null },
    resolveMediaUrl: () => null,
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

function issuePaths(block: unknown): string[] {
  const result = ebookBlockSchema.safeParse(block)
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'))
}

describe('S4 chart: schema', () => {
  it('accepts every chart type with its own shape', () => {
    for (const block of [barChart(), barChart({ chartType: 'line' }), comboChart(), pieChart(), stackedHorizontal(13)]) {
      expect(issuePaths(block), block.payload.chartType).toEqual([])
    }
    expect(ebookChapterDocumentSchema.safeParse(docOf(barChart(), comboChart(), pieChart(), stackedHorizontal(3))).success).toBe(true)
  })

  it('is a content block of the core kinds, not an exercise', () => {
    const parsed = ebookBlockSchema.parse(barChart())
    expect(CORE_BLOCK_KINDS).toContain('chart')
    expect(isExerciseBlock(parsed)).toBe(false)
  })

  it('requires fallbackText, so an older app can show the numbers as text', () => {
    const { fallbackText: _drop, ...withoutFallback } = barChart()
    expect(issuePaths(withoutFallback)).toEqual(['fallbackText'])
  })

  it('requires one value per category in every series', () => {
    expect(issuePaths(barChart({ series: [{ seriesId: 'min', label: '운동 시간', values: [30, 45] }] }))).toEqual(['payload.series.0.values'])
  })

  it('rejects an unknown chart type, empty data and non-finite values', () => {
    expect(issuePaths(barChart({ chartType: 'radar' as never })).length).toBeGreaterThan(0)
    expect(issuePaths(barChart({ categories: [], series: [{ seriesId: 'min', label: '운동 시간', values: [] }] })).length).toBeGreaterThan(0)
    expect(issuePaths(barChart({ series: [{ seriesId: 'min', label: '운동 시간', values: [30, Number.NaN, 20] }] })).length).toBeGreaterThan(0)
  })

  it('rejects repeated or colon ids, because translation keys join them with the block id', () => {
    expect(issuePaths(barChart({ categories: [{ categoryId: 'mon', label: '월' }, { categoryId: 'mon', label: '화' }, { categoryId: 'wed', label: '수' }] }))).toEqual(['payload.categories.1.categoryId'])
    expect(issuePaths(barChart({ categories: [{ categoryId: 'a:b', label: '월' }, { categoryId: 'tue', label: '화' }, { categoryId: 'wed', label: '수' }] }))).toEqual(['payload.categories.0.categoryId'])
    const twoSeries = barChart({ series: [{ seriesId: 's', label: '가', values: [1, 2, 3] }, { seriesId: 's', label: '나', values: [1, 2, 3] }] })
    expect(issuePaths(twoSeries)).toEqual(['payload.series.1.seriesId'])
    expect(issuePaths({ ...barChart(), blockId: 'unit:c1' })).toEqual(['blockId'])
  })

  it('keeps pie to one series of non-negative values that do not all equal zero', () => {
    expect(issuePaths({ ...pieChart(), payload: { ...pieChart().payload, series: [...pieChart().payload.series, { seriesId: 'b', label: '나', values: [1, 1, 1, 1, 1] }] } })).toEqual(['payload.series'])
    expect(issuePaths(pieChart([35, -1, 20, 10, 4]))).toEqual(['payload.series.0.values'])
    expect(issuePaths(pieChart([0, 0, 0, 0, 0]))).toEqual(['payload.series.0.values'])
    expect(issuePaths({ ...pieChart(), payload: { ...pieChart().payload, stacked: true } })).toEqual(['payload.stacked'])
  })

  it('allows render and axis only on a bar-line chart, which needs a bar and a line', () => {
    expect(issuePaths(barChart({ series: [{ seriesId: 'min', label: '운동 시간', values: [30, 45, 20], render: 'line' }] }))).toEqual(['payload.series.0.render'])
    expect(issuePaths(barChart({ series: [{ seriesId: 'min', label: '운동 시간', values: [30, 45, 20], axis: 'secondary' }] }))).toEqual(['payload.series.0.axis'])
    const onlyBars = comboChart()
    onlyBars.payload.series = onlyBars.payload.series.slice(0, 2)
    expect(issuePaths(onlyBars)).toEqual(['payload.series'])
    const secondaryBar = comboChart()
    secondaryBar.payload.series[0] = { ...secondaryBar.payload.series[0]!, axis: 'secondary' }
    expect(issuePaths(secondaryBar)).toEqual(['payload.series.0.axis'])
  })

  it('stacks only bar charts, and only non-negative bar values', () => {
    expect(issuePaths(barChart({ chartType: 'line', stacked: true }))).toEqual(['payload.stacked'])
    const negative = stackedHorizontal(3)
    negative.payload.series[0]!.values[1] = -2
    expect(issuePaths(negative)).toEqual(['payload.series.0.values'])
  })

  it('turns a chart into the fallback placeholder on an app that does not know the kind or the chart type', () => {
    const futureType = { ...barChart(), payload: { ...barChart().payload, chartType: 'radar' } }
    const result = migrateEbookDocument(docOf(futureType as never), { tolerateUnknownBlocks: true })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const block = result.document.pages[0]!.blocks[0]!
    expect(block.kind === 'custom' && block.payload.fallbackText).toBe('하루 운동 시간: 월 30분, 화 45분, 수 20분')
    const oldKind = { ...barChart(), kind: 'chart-v0' }
    const old = migrateEbookDocument(docOf(oldKind as never), { tolerateUnknownBlocks: true })
    expect(old.ok && old.replacedBlocks.map((replaced) => replaced.kind)).toEqual(['chart-v0'])
  })
})

describe('S4 chart: ids, translation keys, media, guards and diff', () => {
  it('gives the title, source note, category labels and series labels their own translation keys', () => {
    const keys = extractTranslationKeys(docOf(barChart()))
    expect(keys).toEqual(
      [
        translationKey.block('c1'),
        translationKey.caption('c1'),
        translationKey.chartCategory('c1', 'mon'),
        translationKey.chartCategory('c1', 'tue'),
        translationKey.chartCategory('c1', 'wed'),
        translationKey.chartSeries('c1', 'min'),
      ].sort(),
    )
    expect(parseTranslationKey('chartCategory:c1:mon')).toEqual({ scope: 'chartCategory', id: 'c1:mon' })
    expect(parseTranslationKey('chartSeries:c1:min')).toEqual({ scope: 'chartSeries', id: 'c1:min' })
    expect(extractTranslationKeys(docOf(barChart({ sourceNote: undefined })))).not.toContain(translationKey.caption('c1'))
  })

  it('adds no media, no answer ids and no numbering findings', () => {
    const doc = docOf(barChart(), pieChart())
    expect(extractMediaAssetIds(doc)).toEqual([])
    expect([...collectEbookDocumentIds(doc)].sort()).toEqual(['c1', 'c3', 'p1'])
    expect(findDuplicateItemIndexIssues(doc)).toEqual([])
  })

  it('checks every label of the chart with the source-language guard', () => {
    const leak = barChart({ title: 'Thời gian', categories: [{ categoryId: 'mon', label: 'Thứ hai' }, { categoryId: 'tue', label: '화' }, { categoryId: 'wed', label: '수' }] })
    expect(findUnexpectedLocalizedText(docOf(leak)).map((issue) => issue.path)).toEqual([
      'pages[0].blocks[0].payload.title',
      'pages[0].blocks[0].payload.categories[0].label',
    ])
  })

  it('never asks for a new exerciseVersion, since a chart holds no answers', () => {
    expect(diffExerciseSemantics(docOf(barChart()), docOf(barChart({ series: [{ seriesId: 'min', label: '시간', values: [1, 2, 3] }] })))).toEqual([])
  })
})

describe('S4 chart: geometry', () => {
  it('builds a scale from zero with round ticks that cover the data', () => {
    expect(chartScale([30, 45, 20])).toEqual({ min: 0, max: 50, ticks: [0, 10, 20, 30, 40, 50] })
    expect(chartScale([3.2, 13.6])).toEqual({ min: 0, max: 14, ticks: [0, 2, 4, 6, 8, 10, 12, 14] })
    expect(chartScale([-5, 12]).min).toBeLessThanOrEqual(-5)
    expect(chartScale([0, 0])).toEqual({ min: 0, max: 1, ticks: [0, 0.2, 0.4, 0.6, 0.8, 1] })
  })

  it('formats values with grouping and at most two decimals', () => {
    expect(formatChartValue(375616)).toBe('375,616')
    expect(formatChartValue(3.256)).toBe('3.26')
  })
})

describe('S4 chart: renderer', () => {
  it('draws an SVG image with an accessible name and a numeric table for screen readers', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(barChart())} host={makeHost()} />)
    const chart = container.querySelector('[data-chart="c1"]')!
    const svg = chart.querySelector('svg')!
    expect(svg.getAttribute('role')).toBe('img')
    expect(document.getElementById(svg.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('하루 운동 시간')
    const table = chart.querySelector('table')!
    expect(table.className).not.toContain('sr-only')
    expect(table.parentElement?.className).toContain('sr-only')
    expect(svg.getAttribute('aria-describedby')).toBe(table.id)
    const rows = [...table.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent))
    expect(rows).toEqual([
      ['월', '30'],
      ['화', '45'],
      ['수', '20'],
    ])
    expect([...table.querySelectorAll('thead th')].map((cell) => cell.textContent)).toEqual(['ebook.chart.category', '운동 시간 (분)'])
    expect(chart.querySelectorAll('[data-chart-mark="bar"]')).toHaveLength(3)
    expect(chart.textContent).toContain('ebook.chart.unit 분')
    expect(chart.textContent).toContain('자료: 우리 반 조사')
  })

  it('scrolls a wide chart inside its own focusable frame instead of the page', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(stackedHorizontal(20), barChart())} host={makeHost()} />)
    for (const frame of container.querySelectorAll('[data-chart-frame]')) {
      expect(frame.getAttribute('role')).toBe('region')
      expect(frame.getAttribute('tabindex')).toBe('0')
      expect(frame.className).toContain('overflow-x-auto')
    }
  })

  it('draws stacked bars, a legend for several series, and colours from the kit tokens', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(stackedHorizontal(4))} host={makeHost()} />)
    const chart = container.querySelector('[data-chart="c4"]')!
    expect(chart.querySelectorAll('[data-chart-mark="bar"]')).toHaveLength(8)
    expect([...chart.querySelectorAll('[data-chart-legend] li')].map((item) => item.textContent)).toEqual(['매우 찬성', '다소 찬성'])
    const fills = new Set([...chart.querySelectorAll('[data-chart-mark="bar"]')].map((bar) => bar.getAttribute('fill')))
    expect([...fills].sort()).toEqual(['var(--eb-chart-1)', 'var(--eb-chart-2)'])
  })

  it('draws bars and a line on a second axis with value labels', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(comboChart())} host={makeHost()} />)
    const chart = container.querySelector('[data-chart="c2"]')!
    expect(chart.querySelectorAll('[data-chart-mark="bar"]')).toHaveLength(6)
    expect(chart.querySelectorAll('[data-chart-mark="line"]')).toHaveLength(1)
    expect(chart.querySelectorAll('[data-chart-axis="secondary"]')).toHaveLength(1)
    const labels = [...chart.querySelectorAll('[data-chart-value]')].map((label) => label.textContent)
    expect(labels).toContain('375,616')
    expect(labels).toContain('3.7')
  })

  it('turns wide value labels of grouped bars upright so the bars stay narrow', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(comboChart())} host={makeHost()} />)
    const chart = container.querySelector('[data-chart="c2"]')!
    const barWidths = [...chart.querySelectorAll('[data-chart-mark="bar"]')].map((bar) => Number(bar.getAttribute('width')))
    expect(Math.max(...barWidths)).toBeLessThan(20)
    const barLabel = [...chart.querySelectorAll('[data-chart-value]')].find((label) => label.textContent === '375,616')!
    expect(barLabel.getAttribute('transform')).toMatch(/^rotate\(-90 /)
    const lineLabel = [...chart.querySelectorAll('[data-chart-value]')].find((label) => label.textContent === '3.7')!
    expect(lineLabel.getAttribute('transform')).toBeNull()
  })

  it('keeps value labels level when they fit over one bar per category', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(barChart({ showValues: true }))} host={makeHost()} />)
    const labels = [...container.querySelectorAll('[data-chart="c1"] [data-chart-value]')]
    expect(labels.length).toBeGreaterThan(0)
    expect(labels.every((label) => label.getAttribute('transform') === null)).toBe(true)
  })

  it('draws one slice per category for a pie, with a legend that carries the values', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(pieChart())} host={makeHost()} />)
    const chart = container.querySelector('[data-chart="c3"]')!
    expect(chart.querySelectorAll('[data-chart-mark="slice"]')).toHaveLength(5)
    expect([...chart.querySelectorAll('[data-chart-legend] li')].map((item) => item.textContent)).toEqual(['일 35%', '학교 31%', '집값 20%', '이웃 10%', '기타 4%'])
    const single = render(<EbookChapterRenderer document={docOf(pieChart([100]))} host={makeHost()} />)
    expect(single.container.querySelectorAll('[data-chart-mark="slice"]')).toHaveLength(1)
  })

  it('shows translations of the title and labels only when translation is on', () => {
    const translations = {
      [translationKey.block('c1')]: 'Thời gian tập thể dục',
      [translationKey.chartSeries('c1', 'min')]: 'Thời gian',
      [translationKey.chartCategory('c1', 'mon')]: 'Thứ hai',
      [translationKey.caption('c1')]: 'Nguồn: khảo sát lớp',
    }
    const off = render(<EbookChapterRenderer document={docOf(barChart())} host={makeHost({ translations })} />)
    expect(off.container.textContent).not.toContain('Thời gian tập thể dục')
    cleanup()
    const on = render(<EbookChapterRenderer document={docOf(barChart())} host={makeHost({ translations, showTranslation: true })} />)
    const text = on.container.textContent ?? ''
    expect(text).toContain('Thời gian tập thể dục')
    expect(text).toContain('Nguồn: khảo sát lớp')
    expect(on.container.querySelector('table')?.textContent).toContain('Thứ hai')
  })
})

describe('S4 chart: colours and template version', () => {
  const pkgRoot = join(dirname(fileURLToPath(import.meta.url)), '..')

  function luminance(hex: string): number {
    const clean = hex.replace('#', '')
    const channels = [0, 2, 4].map((offset) => {
      const s = Number.parseInt(clean.slice(offset, offset + 2), 16) / 255
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!
  }

  function contrast(fg: string, bg: string): number {
    const l1 = luminance(fg)
    const l2 = luminance(bg)
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
  }

  function chartTokens(css: string, selector: string): string[] {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const block = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? ''
    return [...block.matchAll(/--eb-chart-[2-8]:\s*(#[0-9a-fA-F]{6})/g)].map((match) => match[1]!)
  }

  it('keeps every fixed series colour at 3:1 or more against light and dark paper', () => {
    const css = readFileSync(join(pkgRoot, 'src/core/styles/primitives.css'), 'utf8')
    const light = chartTokens(css, ':where([data-ebook-root])')
    const dark = chartTokens(css, `:where(${darkBlock('[data-ebook-root]')})`)
    expect(light).toHaveLength(7)
    expect(dark).toHaveLength(7)
    for (const paper of ['#ffffff', '#fffdf9']) for (const colour of light) expect(contrast(colour, paper), `${colour}/${paper}`).toBeGreaterThanOrEqual(3)
    for (const paper of ['#18181b', '#1c1a18']) for (const colour of dark) expect(contrast(colour, paper), `${colour}/${paper}`).toBeGreaterThanOrEqual(3)
  })

  it('raises the Book 3 template version for the new closed kind', () => {
    expect(getVolumeManifest('korean-general/book-3')?.templateVersion).toBe(2)
  })
})

describe('S4 chart: one colour per series and per pie slice', () => {
  function slicePie(count: number): ChartBlock {
    const categories = Array.from({ length: count }, (_, idx) => ({ categoryId: `s${String(idx)}`, label: `항목${String(idx + 1)}` }))
    return { ...pieChart(), payload: { ...pieChart().payload, categories, series: [{ seriesId: 'share', label: '비율', values: categories.map(() => 10) }] } }
  }

  function manySeries(count: number): ChartBlock {
    const series = Array.from({ length: count }, (_, idx) => ({ seriesId: `r${String(idx)}`, label: `지역${String(idx + 1)}`, values: [10 + idx, 20, 30] }))
    return barChart({ series })
  }

  it('has a distinct colour token for every series up to the series limit', () => {
    expect(CHART_PALETTE_SIZE).toBe(8)
    expect(new Set(Array.from({ length: CHART_PALETTE_SIZE }, (_, idx) => chartColour(idx))).size).toBe(CHART_PALETTE_SIZE)
    expect(ebookBlockSchema.safeParse(manySeries(CHART_PALETTE_SIZE)).success).toBe(true)
    expect(ebookBlockSchema.safeParse(manySeries(CHART_PALETTE_SIZE + 1)).success).toBe(false)
    const { container } = render(<EbookChapterRenderer document={docOf(manySeries(CHART_PALETTE_SIZE))} host={makeHost()} />)
    const legend = [...container.querySelectorAll('[data-chart="c1"] [data-chart-legend] li span[aria-hidden="true"]')]
    expect(new Set(legend.map((swatch) => (swatch as HTMLElement).style.backgroundColor)).size).toBe(CHART_PALETTE_SIZE)
  })

  it('never gives two neighbouring pie slices the same colour, first and last included', () => {
    for (let count = 2; count <= CHART_PALETTE_SIZE; count += 1) {
      const { container, unmount } = render(<EbookChapterRenderer document={docOf(slicePie(count))} host={makeHost()} />)
      const fills = [...container.querySelectorAll('[data-chart-mark="slice"]')].map((slice) => slice.getAttribute('fill'))
      expect(fills).toHaveLength(count)
      fills.forEach((fill, idx) => expect(fill, `${String(count)} slices, slice ${String(idx)}`).not.toBe(fills[(idx + 1) % count]))
      unmount()
    }
  })

  it('refuses a pie with more slices than there are colours', () => {
    expect(ebookBlockSchema.safeParse(slicePie(CHART_PALETTE_SIZE)).success).toBe(true)
    expect(issuePaths(slicePie(CHART_PALETTE_SIZE + 1))).toContain('payload.categories')
  })
})

describe('S4 chart: values whose labels have no room', () => {
  it('shows the data table under the chart when a value label had to be hidden', () => {
    const crowded = { ...BOOK456_SCHEMA_B_PAGE.blocks.find((block) => block.blockId === 'b456-c3')!, blockId: 'c1' } as ChartBlock
    const { container } = render(<EbookChapterRenderer document={docOf(crowded)} host={makeHost()} />)
    const chart = container.querySelector('[data-chart="c1"]')!
    const labels = [...chart.querySelectorAll('[data-chart-value]')].map((label) => label.textContent)
    expect(labels.length).toBeLessThan(30)
    const frame = chart.querySelector('[data-chart-table]')!
    expect(frame.getAttribute('data-chart-table')).toBe('visible')
    expect(frame.closest('.sr-only')).toBeNull()
    expect(frame.className).not.toContain('sr-only')
    expect(frame.getAttribute('role')).toBe('region')
    expect(frame.getAttribute('tabindex')).toBe('0')
    expect(document.getElementById(frame.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('최근 10년 도서관 이용 추세')
    const rows = [...frame.querySelectorAll('tbody tr')].map((row) => [...row.children].map((cell) => cell.textContent))
    expect(rows).toHaveLength(10)
    expect(rows[0]).toEqual(['2016', '375,616', '12,188', '3.2'])
  })

  it('keeps the data table for screen readers only when every value label has a place', () => {
    const { container } = render(<EbookChapterRenderer document={docOf(barChart({ showValues: true }))} host={makeHost()} />)
    const frame = container.querySelector('[data-chart="c1"] [data-chart-table]')!
    expect(frame.getAttribute('data-chart-table')).toBe('hidden')
    expect(frame.className).toContain('sr-only')
  })
})

describe('S4 chart: value labels of negative horizontal bars', () => {
  it('puts the label of a negative bar before its left end, clear of the category labels', () => {
    const chart = barChart({
      chartType: 'bar-horizontal',
      showValues: true,
      categories: [
        { categoryId: 'a', label: '수출' },
        { categoryId: 'b', label: '수입' },
      ],
      series: [{ seriesId: 'chg', label: '증감', values: [-12.5, 30] }],
    })
    const { container } = render(<EbookChapterRenderer document={docOf(chart)} host={makeHost()} />)
    const bars = [...container.querySelectorAll('[data-chart="c1"] [data-chart-mark="bar"]')]
    const labels = [...container.querySelectorAll('[data-chart="c1"] [data-chart-value]')]
    const negativeBar = Number(bars[0]!.getAttribute('x'))
    const negative = labels.find((label) => label.textContent === '-12.5')!
    expect(negative.getAttribute('text-anchor')).toBe('end')
    expect(Number(negative.getAttribute('x'))).toBe(negativeBar - 4)
    const categoryText = [...container.querySelectorAll('[data-chart="c1"] svg text')].find((text) => text.textContent === '수출')!
    expect(Number(negative.getAttribute('x')) - 11 * 5 * 0.6).toBeGreaterThan(Number(categoryText.getAttribute('x')))
    const positive = labels.find((label) => label.textContent === '30')!
    expect(positive.getAttribute('text-anchor')).toBe('start')
  })
})

describe('S4 chart: visible category translations', () => {
  it('lists the category translations under an axis chart only when translation is on', () => {
    const translations = { [translationKey.chartCategory('c1', 'mon')]: 'Thứ hai', [translationKey.chartCategory('c1', 'tue')]: 'Thứ ba' }
    const off = render(<EbookChapterRenderer document={docOf(barChart())} host={makeHost({ translations })} />)
    expect(off.container.querySelector('[data-chart-category-translations]')).toBeNull()
    cleanup()
    const { container } = render(<EbookChapterRenderer document={docOf(barChart())} host={makeHost({ translations, showTranslation: true })} />)
    const list = container.querySelector('[data-chart-category-translations]')!
    expect(list.closest('.sr-only')).toBeNull()
    expect([...list.querySelectorAll('li')].map((item) => item.textContent)).toEqual(['월 · Thứ hai', '화 · Thứ ba'])
  })

  it('shows the category translation next to each pie legend entry', () => {
    const translations = { [translationKey.chartCategory('c3', 'work')]: 'Công việc' }
    const { container } = render(<EbookChapterRenderer document={docOf(pieChart())} host={makeHost({ translations, showTranslation: true })} />)
    const legend = [...container.querySelectorAll('[data-chart="c3"] [data-chart-legend] li')].map((item) => item.textContent)
    expect(legend[0]).toBe('일 · Công việc 35%')
    expect(legend[1]).toBe('학교 31%')
    expect(container.querySelector('[data-chart-category-translations]')).toBeNull()
  })
})
