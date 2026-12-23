import { describe, expect, it } from 'vitest'

import { chapterResumePosition, isStartPlace, mergePositions, openAtStart, parseReadChapterIds, resetChapter, resumeTarget, START_POSITION } from './reading-position'

const chapters = [
  { id: 'c2', position: 2 },
  { id: 'c1', position: 1 },
  { id: 'c3', position: 3 },
]

describe('resumeTarget', () => {
  it('starts at the first chapter, continues the current one, then moves to the next unread', () => {
    expect(resumeTarget(START_POSITION, chapters, false)).toEqual({ kind: 'start', chapterId: 'c1' })
    expect(resumeTarget({ ...START_POSITION, chapterId: 'c2' }, chapters, false)).toEqual({ kind: 'continue', chapterId: 'c2', number: 2 })
    expect(resumeTarget({ ...START_POSITION, chapterId: 'c2', readChapterIds: ['c1', 'c2'] }, chapters, false)).toEqual({ kind: 'continue', chapterId: 'c3', number: 3 })
  })

  it('says the story is read, and whether more chapters may come', () => {
    const done = { ...START_POSITION, chapterId: 'c3', readChapterIds: ['c1', 'c2', 'c3'] }
    expect(resumeTarget(done, chapters, false)).toEqual({ kind: 'finished', waitingForMore: true })
    expect(resumeTarget(done, chapters, true)).toEqual({ kind: 'finished', waitingForMore: false })
    expect(resumeTarget(START_POSITION, [], false)).toEqual({ kind: 'empty' })
  })

  it('starts over when the saved chapter is no longer published', () => {
    expect(resumeTarget({ ...START_POSITION, chapterId: 'hidden' }, chapters, false)).toEqual({ kind: 'start', chapterId: 'c1' })
  })
})

describe('parseReadChapterIds', () => {
  it('reads JSON text or an array and ignores anything else', () => {
    expect(parseReadChapterIds('["a","b"]')).toEqual(['a', 'b'])
    expect(parseReadChapterIds(['a', 3])).toEqual(['a'])
    expect(parseReadChapterIds('{oops')).toEqual([])
    expect(parseReadChapterIds(null)).toEqual([])
  })
})

describe('mergePositions (STY-17)', () => {
  it('keeps the newer place and the union of read chapters', () => {
    const older = { ...START_POSITION, chapterId: 'c3', paragraphId: 'p1', readChapterIds: ['c1', 'c2'], readAt: '2026-12-13T10:00:00.000Z' }
    const newer = { ...START_POSITION, chapterId: 'c5', paragraphId: 'p9', readChapterIds: ['c4'], readAt: '2026-12-13T10:05:00.000Z' }
    expect(mergePositions(older, newer)).toEqual({ ...newer, readChapterIds: ['c4', 'c1', 'c2'] })
    expect(mergePositions(newer, older)).toEqual({ ...newer, readChapterIds: ['c4', 'c1', 'c2'] })
  })

  it('treats an unknown time as the oldest', () => {
    const known = { ...START_POSITION, chapterId: 'c2', readAt: '2026-12-13T10:00:00.000Z' }
    expect(mergePositions({ ...START_POSITION, chapterId: 'c9' }, known).chapterId).toBe('c2')
  })
})

describe('chapterResumePosition (AC-ST24)', () => {
  const place = { paragraphId: 'p7', charOffset: 12, paragraphPosition: 7, ratio: 0.7, readAt: '2026-12-13T01:00:00.000Z' }
  const story = { ...START_POSITION, chapterId: 'c3', paragraphId: 'q1', charOffset: 4, paragraphPosition: 1, ratio: 0.1, readChapterIds: ['c1'], readAt: '2026-12-13T02:00:00.000Z' }

  it('opens a chapter at its own place while the story went on to another chapter', () => {
    expect(chapterResumePosition(story, { c2: place }, 'c2')).toEqual({ ...place, chapterId: 'c2', readChapterIds: ['c1'] })
  })

  it('keeps the story position of the same chapter when it is newer than the chapter place (saved before places existed, or kept on the device)', () => {
    expect(chapterResumePosition(story, { c3: { ...place, readAt: '2026-12-13T00:00:00.000Z' } }, 'c3')).toEqual(story)
    expect(chapterResumePosition(story, {}, 'c3')).toEqual(story)
  })

  it('starts a chapter with no place of its own at the top, keeping the chapters already read', () => {
    expect(chapterResumePosition(story, {}, 'c2')).toEqual({ ...START_POSITION, chapterId: 'c2', readChapterIds: ['c1'] })
  })
})

describe('openAtStart (AC-ST25)', () => {
  const saved = { ...START_POSITION, chapterId: 'c3', paragraphId: 'p9', paragraphPosition: 9, ratio: 1, readChapterIds: ['c2', 'c3'], readAt: '2026-12-23T08:00:00.000Z' }

  it('leaves out a place saved before the learner moved on to the chapter, and keeps the read chapters', () => {
    expect(openAtStart(saved, 'c3', Date.parse('2026-12-23T09:00:00.000Z'))).toEqual({ ...START_POSITION, chapterId: 'c3', readChapterIds: ['c2', 'c3'] })
  })

  it('keeps a place saved since then, so a reload comes back to it', () => {
    expect(openAtStart(saved, 'c3', Date.parse('2026-12-23T07:00:00.000Z'))).toBe(saved)
  })

  it('keeps the place when the chapter was opened any other way', () => {
    expect(openAtStart(saved, 'c3', undefined)).toBe(saved)
  })
})

describe('resetChapter (STY-20)', () => {
  const at = '2026-12-23T10:00:00.000Z'
  const position = { ...START_POSITION, chapterId: 'c2', paragraphId: 'p5', charOffset: 4, paragraphPosition: 5, ratio: 0.6, readChapterIds: ['c1', 'c2'], readAt: '2026-12-23T08:00:00.000Z' }

  it('drops only the read mark of a chapter the story did not stop in', () => {
    expect(resetChapter(position, 'c1', at)).toEqual({ ...position, readChapterIds: ['c2'] })
  })

  it('puts the story at the start of the chapter it stopped in', () => {
    const reset = resetChapter(position, 'c2', at)
    expect(reset).toEqual({ ...START_POSITION, chapterId: 'c2', readChapterIds: ['c1'], readAt: at })
    expect(isStartPlace(reset)).toBe(true)
  })
})
