import { describe, expect, it } from 'vitest'

import type { EbookBlock } from '../src/core/schema/index.ts'
import { deriveRecipeFrames, isRecipeHeading } from '../src/series/topik/strategies/page-layout-strategy.tsx'

const tip = (blockId: string, region?: 'right-col'): EbookBlock => ({ blockId, kind: 'page-note', region, payload: { tone: 'tip', body: 'Tip' } })
const info = (blockId: string): EbookBlock => ({ blockId, kind: 'page-note', payload: { tone: 'info', body: 'Info' } })
const example = (blockId: string, region?: 'right-col'): EbookBlock => ({
  blockId,
  kind: 'example-box',
  region,
  payload: { label: blockId, lines: [{ lineId: `${blockId}-l`, text: 'Line' }] },
})
const heading = (blockId: string, title: string, level?: 1 | 2 | 3, region?: 'right-col'): EbookBlock => ({
  blockId,
  kind: 'section-heading',
  region,
  payload: { level, title },
})

describe('TOPIK page layout: what the series tells the split aside layout', () => {
  it('frames a tip and the example right after it as one recipe card', () => {
    expect(deriveRecipeFrames([tip('t1'), example('e1'), example('e2')])).toEqual([{ start: 0, length: 2 }])
    expect(deriveRecipeFrames([example('e0'), tip('t1'), example('e1'), tip('t2'), example('e2')])).toEqual([
      { start: 1, length: 2 },
      { start: 3, length: 2 },
    ])
  })

  it('leaves a tip alone when no example of the main column follows it', () => {
    expect(deriveRecipeFrames([tip('t1')])).toEqual([])
    expect(deriveRecipeFrames([tip('t1'), info('n1'), example('e1')])).toEqual([])
    expect(deriveRecipeFrames([tip('t1'), example('e1', 'right-col')])).toEqual([])
    expect(deriveRecipeFrames([tip('t1', 'right-col'), example('e1')])).toEqual([])
    expect(deriveRecipeFrames([info('n1'), example('e1')])).toEqual([])
  })

  it('frames the second of two tips in a row with the example', () => {
    expect(deriveRecipeFrames([tip('t1'), tip('t2'), example('e1')])).toEqual([{ start: 1, length: 2 }])
  })

  it('lets a heading of level 3, or one that names its part after a bar, take the cap of the aside', () => {
    expect(isRecipeHeading(heading('h', '황금 레시피', 3))).toBe(true)
    expect(isRecipeHeading(heading('h', '읽기 10번 | 기출문제', 2))).toBe(true)
    expect(isRecipeHeading(heading('h', '읽기 10번', 2))).toBe(false)
    expect(isRecipeHeading(heading('h', '읽기 10번 | 기출문제', 2, 'right-col'))).toBe(false)
    expect(isRecipeHeading(tip('t1'))).toBe(false)
  })
})
