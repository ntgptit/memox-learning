import { describe, expect, it } from 'vitest'

import { boxesOverlap, placeValueLabels, valueLabelBox, type LabelBox, type LabelSpot } from '../src/core/blocks/chart-labels.ts'
import { POINT_RADIUS, VALUE_FONT, verticalChartLayout } from '../src/core/blocks/chart-vertical-layout.ts'
import type { EbookBlock } from '../src/core/schema/index.ts'
import { BOOK456_SCHEMA_B_PAGE } from '../fixtures/korean-general-book456-schema-b.ts'

type ChartPayload = Extract<EbookBlock, { kind: 'chart' }>['payload']

function categories(count: number, prefix: string) {
  return Array.from({ length: count }, (_, idx) => ({ categoryId: `${prefix}${String(idx + 1)}`, label: `${prefix}${String(idx + 1)}` }))
}

function series(id: string, values: number[], render?: 'bar' | 'line') {
  return { seriesId: id, label: id, values, ...(render ? { render } : {}) }
}

const MONTHLY_BAR_LINE: ChartPayload = {
  chartType: 'bar-line',
  showValues: true,
  categories: categories(12, 'M'),
  series: [
    series('total', [2428, 2620, 3431, 4426, 5863, 4080, 9927, 8982, 3676, 4713, 3307, 3789], 'bar'),
    series('a', [1521, 1533, 1515, 1936, 2622, 1879, 6647, 6456, 3034, 2326, 1784, 2257], 'line'),
    series('b', [1200, 1242, 2131, 2716, 3720, 2470, 4445, 3208, 1869, 2692, 1612, 1652], 'line'),
  ],
}

const REGIONAL_BAR_LINE: ChartPayload = {
  chartType: 'bar-line',
  showValues: true,
  categories: categories(16, 'R'),
  series: [
    series('total', [17968, 8632, 4703, 6465, 3181, 3312, 2302, 27677, 17198, 7198, 13033, 9644, 12930, 12265, 17266, 3940], 'bar'),
    series('a', [6208, 3980, 1833, 2528, 1507, 1382, 767, 10161, 11796, 3811, 7088, 4577, 6571, 6633, 8026, 2452], 'line'),
    series('b', [10378, 4104, 2532, 3474, 1476, 1703, 1355, 15457, 4757, 2986, 5241, 4469, 5608, 4966, 8166, 1311], 'line'),
  ],
}

const CLOSE_THREE_LINES: ChartPayload = {
  chartType: 'line',
  showValues: true,
  unit: '%',
  categories: categories(3, 'D'),
  series: [series('a', [17.3, 4.4, 25.2]), series('b', [17.6, 14.1, 6]), series('c', [16.9, 12.7, 6.1])],
}

const TWO_RISING_LINES: ChartPayload = {
  chartType: 'line',
  showValues: true,
  categories: categories(7, 'Y'),
  series: [series('a', [65.6, 70, 72.8, 75.5, 79.2, 83.3, 83.8]), series('b', [58.7, 61.8, 64.4, 67.3, 71.7, 76.5, 77])],
}

const TWO_PARALLEL_LINES: ChartPayload = {
  chartType: 'line',
  showValues: true,
  categories: categories(4, 'Y'),
  series: [series('a', [27.8, 28.4, 29.3, 30.9]), series('b', [24.8, 25.4, 26.5, 27.8])],
}

const secondaryAxisBlock = BOOK456_SCHEMA_B_PAGE.blocks.find((block) => block.blockId === 'b456-c3')
if (secondaryAxisBlock?.kind !== 'chart') throw new Error('fixture b456-c3 missing')
const SECONDARY_AXIS: ChartPayload = secondaryAxisBlock.payload

const CASES: [string, ChartPayload][] = [
  ['12 months, one bar and two lines on one axis', MONTHLY_BAR_LINE],
  ['16 regions, one bar and two lines on one axis', REGIONAL_BAR_LINE],
  ['three lines within 1 point of each other', CLOSE_THREE_LINES],
  ['two rising lines 7 points apart', TWO_RISING_LINES],
  ['two lines 3 points apart', TWO_PARALLEL_LINES],
  ['bars with a line on a second axis', SECONDARY_AXIS],
]

function pointBox(x: number, y: number): LabelBox {
  const reach = POINT_RADIUS + 0.75
  return { left: x - reach, right: x + reach, top: y - reach, bottom: y + reach }
}

function valueCount(payload: ChartPayload): number {
  return payload.series.reduce((sum, item) => sum + item.values.length, 0)
}

describe('chart value labels on data like the digitised books', () => {
  it.each(CASES)('%s: the old fixed spots made labels collide', (_name, payload) => {
    const layout = verticalChartLayout(payload)
    const uprightBars = payload.series.filter((item) => item.render !== 'line').length > 1
    const barValues = new Map<string, number>(payload.series.flatMap((item) => payload.categories.map((category, idx) => [`${item.seriesId}:${category.categoryId}`, item.values[idx] ?? 0] as const)))
    const naive = [
      ...layout.bars.map((bar) => {
        const text = String(barValues.get(bar.key) ?? 0)
        const centre = bar.x + bar.width / 2
        return uprightBars
          ? valueLabelBox(text, { x: centre + 4, y: bar.y - 4, anchor: 'start', upright: true }, VALUE_FONT)
          : valueLabelBox(text, { x: centre, y: bar.y - 4, anchor: 'middle', upright: false }, VALUE_FONT)
      }),
      ...layout.lines.flatMap((line) =>
        line.points.map((point) => valueLabelBox(String(point.value), { x: point.x, y: point.y - 8, anchor: 'middle', upright: false }, VALUE_FONT)),
      ),
    ]
    const points = layout.lines.flatMap((line) => line.points.map((point) => pointBox(point.x, point.y)))
    const collisions = naive.filter((box, idx) => naive.some((other, j) => j !== idx && boxesOverlap(box, other)) || points.some((point) => boxesOverlap(box, point)))
    expect(collisions.length).toBeGreaterThan(0)
  })

  it.each(CASES)('%s: no two value labels overlap and no label covers a point', (_name, payload) => {
    const layout = verticalChartLayout(payload)
    const boxes = layout.labels.map((label) => ({ key: label.key, box: valueLabelBox(label.text, label, VALUE_FONT) }))
    boxes.forEach((a, idx) => {
      for (const b of boxes.slice(idx + 1)) expect(boxesOverlap(a.box, b.box), `${a.key} vs ${b.key}`).toBe(false)
    })
    for (const line of layout.lines) {
      for (const point of line.points) {
        for (const { key, box } of boxes) expect(boxesOverlap(box, pointBox(point.x, point.y)), `${key} on point ${String(point.value)}`).toBe(false)
      }
    }
    for (const { key, box } of boxes) {
      expect(box.left, key).toBeGreaterThanOrEqual(0)
      expect(box.right, key).toBeLessThanOrEqual(layout.width)
      expect(box.top, key).toBeGreaterThanOrEqual(0)
    }
  })

  it.each(CASES)('%s: in each category the line labels keep the top-to-bottom order of their points', (_name, payload) => {
    const layout = verticalChartLayout(payload)
    const byKey = new Map(layout.labels.map((label) => [label.key, label]))
    payload.categories.forEach((category, catIdx) => {
      const points = layout.lines
        .map((line) => line.points[catIdx]!)
        .filter((point) => byKey.has(point.key))
        .sort((a, b) => a.y - b.y || a.key.localeCompare(b.key))
      const labelOrder = [...points].sort((a, b) => byKey.get(a.key)!.y - byKey.get(b.key)!.y || a.y - b.y || a.key.localeCompare(b.key))
      expect(labelOrder.map((point) => point.key), category.categoryId).toEqual(points.map((point) => point.key))
    })
  })

  it.each(CASES)('%s: every value is either labelled or listed as hidden', (_name, payload) => {
    const layout = verticalChartLayout(payload)
    expect(layout.labels.length + layout.hiddenLabels.length).toBe(valueCount(payload))
    expect(new Set([...layout.labels.map((label) => label.key), ...layout.hiddenLabels]).size).toBe(valueCount(payload))
  })

  it('splits close lines above, beside and below their points in the order of the lines', () => {
    const layout = verticalChartLayout(CLOSE_THREE_LINES)
    expect(layout.hiddenLabels).toEqual([])
    const first = layout.labels.filter((label) => label.key.endsWith(':D1'))
    const pointYs = layout.lines.map((line) => line.points[0]!.y)
    expect(first).toHaveLength(3)
    expect(first.some((label) => label.y < Math.min(...pointYs))).toBe(true)
    expect(first.some((label) => label.y > Math.max(...pointYs))).toBe(true)
    expect([...first].sort((a, b) => a.y - b.y).map((label) => label.text)).toEqual(['17.6', '17.3', '16.9'])
  })

  it('moves upright bar labels into a tall bar when a line point sits on their spot, and hides them on a short one', () => {
    const layout = verticalChartLayout(SECONDARY_AXIS)
    const tallBars = layout.labels.filter((label) => label.upright && label.key.startsWith('all:'))
    expect(tallBars).toHaveLength(10)
    expect(tallBars.some((label) => label.anchor === 'end')).toBe(true)
    expect(layout.hiddenLabels.every((key) => key.startsWith('kids:'))).toBe(true)
    expect(layout.labels.filter((label) => label.key.startsWith('rate:'))).toHaveLength(10)
  })
})

describe('placeValueLabels', () => {
  const bounds: LabelBox = { left: 0, top: 0, right: 200, bottom: 200 }
  const above: LabelSpot = { x: 100, y: 50, anchor: 'middle', upright: false }
  const below: LabelSpot = { x: 100, y: 80, anchor: 'middle', upright: false }

  it('takes the first spot that is free, in the order given', () => {
    const blocker = valueLabelBox('99', above, VALUE_FONT)
    const result = placeValueLabels([{ key: 'k', text: '12', spots: [above, below] }], [blocker], bounds, VALUE_FONT)
    expect(result.placed).toEqual([{ ...below, key: 'k', text: '12' }])
    expect(result.hidden).toEqual([])
  })

  it('hides a label only when every spot collides or leaves the chart', () => {
    const outside: LabelSpot = { x: 199, y: 50, anchor: 'start', upright: false }
    const result = placeValueLabels([{ key: 'k', text: '12', spots: [above, outside] }], [valueLabelBox('99', above, VALUE_FONT)], bounds, VALUE_FONT)
    expect(result.placed).toEqual([])
    expect(result.hidden).toEqual(['k'])
  })

  it('treats labels it already placed as obstacles for later ones', () => {
    const result = placeValueLabels(
      [
        { key: 'a', text: '17.3', spots: [above, below] },
        { key: 'b', text: '17.6', spots: [above, below] },
      ],
      [],
      bounds,
      VALUE_FONT,
    )
    expect(result.placed.map((label) => [label.key, label.y])).toEqual([
      ['a', 50],
      ['b', 80],
    ])
  })

  it('measures an upright label along the vertical axis', () => {
    const box = valueLabelBox('375,616', { x: 50, y: 100, anchor: 'start', upright: true }, VALUE_FONT)
    expect(box.bottom - box.top).toBeGreaterThan(box.right - box.left)
    expect(box.bottom).toBeCloseTo(101.5)
  })
})
