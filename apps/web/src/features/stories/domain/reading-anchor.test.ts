import { describe, expect, it } from 'vitest'

import {
  advancePosition,
  anchorBlocksOf,
  chapterRatio,
  hasReadEnough,
  isChapterFinished,
  READ_DWELL_MS,
  resumeAnchor,
} from './reading-anchor'
import { START_POSITION } from './reading-position'

const blocks = [
  { id: 'p1', position: 1, length: 100 },
  { id: 'p2', position: 2, length: 300 },
  { id: 'img', position: 4, length: 0 },
  { id: 'p5', position: 5, length: 99 },
]

describe('anchorBlocksOf', () => {
  it('measures text blocks by their own characters and pairs each with its stored position', () => {
    expect(
      anchorBlocksOf(
        [
          { id: 'a', kind: 'text', text: 'Hello', marks: [], translation: 'Xin chào' },
          { id: 'b', kind: 'image', assetId: 'x', caption: 'cap' },
          { id: 'c', kind: 'divider' },
        ],
        [1, 3, 7],
      ),
    ).toEqual([
      { id: 'a', position: 1, length: 5 },
      { id: 'b', position: 3, length: 0 },
      { id: 'c', position: 7, length: 0 },
    ])
  })

  it('numbers the blocks in order when the positions are not known', () => {
    expect(anchorBlocksOf([{ id: 'a', kind: 'divider' }, { id: 'b', kind: 'divider' }], null).map((block) => block.position)).toEqual([1, 2])
  })
})

describe('chapterRatio (STY-19)', () => {
  it('counts characters, not blocks, and gives empty blocks one character', () => {
    expect(chapterRatio(blocks, 0, 0)).toBe(0)
    expect(chapterRatio(blocks, 1, 150)).toBeCloseTo(250 / 500)
    expect(chapterRatio(blocks, 3, 99)).toBe(1)
    expect(chapterRatio(blocks, 1, 9999)).toBeCloseTo(400 / 500)
    expect(chapterRatio([], 0, 0)).toBe(0)
  })
})

describe('isChapterFinished (STY-13)', () => {
  it('finishes at the last block or past 90 % of the characters', () => {
    expect(isChapterFinished(blocks, 3, 0)).toBe(true)
    expect(isChapterFinished(blocks, 1, 290)).toBe(false)
    expect(isChapterFinished([{ id: 'a', position: 1, length: 1000 }, { id: 'b', position: 2, length: 10 }], 0, 950)).toBe(true)
    expect(isChapterFinished([], 0, 0)).toBe(false)
  })
})

describe('advancePosition', () => {
  it('keeps the line read as block, character and stored position, and adds a finished chapter once', () => {
    const middle = advancePosition(START_POSITION, 'c1', blocks, 1, 150, '2026-12-13T10:00:00.000Z')
    expect(middle).toEqual({
      chapterId: 'c1',
      paragraphId: 'p2',
      charOffset: 150,
      paragraphPosition: 2,
      ratio: 0.5,
      readChapterIds: [],
      readAt: '2026-12-13T10:00:00.000Z',
    })
    const end = advancePosition(middle, 'c1', blocks, 3, 10, '2026-12-13T10:01:00.000Z')
    expect(end.readChapterIds).toEqual(['c1'])
    expect(advancePosition(end, 'c1', blocks, 0, 0, '2026-12-13T10:02:00.000Z').readChapterIds).toEqual(['c1'])
  })

  it('clamps the block and the character into the chapter', () => {
    const position = advancePosition(START_POSITION, 'c1', blocks, 9, 500, 'now')
    expect(position).toMatchObject({ paragraphId: 'p5', charOffset: 99, paragraphPosition: 5 })
  })
})

describe('resumeAnchor (STY-16)', () => {
  const saved = { ...START_POSITION, chapterId: 'c1', paragraphId: 'p2', charOffset: 120, paragraphPosition: 2, ratio: 0.44 }

  it('returns the saved block and character', () => {
    expect(resumeAnchor(saved, blocks)).toEqual({ index: 1, charOffset: 120 })
  })

  it('clamps the character to a block that got shorter', () => {
    expect(resumeAnchor({ ...saved, charOffset: 5000 }, blocks)).toEqual({ index: 1, charOffset: 300 })
  })

  it('falls back to the nearest earlier block left when the saved one was deleted (ST10)', () => {
    expect(resumeAnchor({ ...saved, paragraphId: 'gone', paragraphPosition: 3 }, blocks)).toEqual({ index: 1, charOffset: 0 })
    expect(resumeAnchor({ ...saved, paragraphId: 'gone', paragraphPosition: 9 }, blocks)).toEqual({ index: 3, charOffset: 0 })
    expect(resumeAnchor({ ...saved, paragraphId: 'gone', paragraphPosition: 1 }, blocks.slice(1))).toEqual({ index: 0, charOffset: 0 })
  })

  it('uses the share of characters when nothing else is known', () => {
    expect(resumeAnchor({ ...saved, paragraphId: null, paragraphPosition: null, ratio: 0.5 }, blocks)).toEqual({ index: 1, charOffset: 150 })
    expect(resumeAnchor({ ...saved, paragraphId: null, paragraphPosition: null, ratio: 1 }, blocks)).toEqual({ index: 3, charOffset: 99 })
  })

  it('starts at the top of an empty chapter', () => {
    expect(resumeAnchor(saved, [])).toEqual({ index: 0, charOffset: 0 })
  })
})

describe('hasReadEnough (STY-18)', () => {
  it('counts a chapter as read once the learner scrolled or stayed long enough', () => {
    expect(hasReadEnough({ scrolled: false, dwellMs: READ_DWELL_MS - 1 })).toBe(false)
    expect(hasReadEnough({ scrolled: false, dwellMs: READ_DWELL_MS })).toBe(true)
    expect(hasReadEnough({ scrolled: true, dwellMs: 0 })).toBe(true)
  })
})
