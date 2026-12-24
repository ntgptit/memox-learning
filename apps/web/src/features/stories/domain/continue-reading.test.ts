import { describe, expect, it } from 'vitest'

import { toContinueReading, type ContinueReadingRow } from './continue-reading'

const row = (overrides: Partial<ContinueReadingRow> = {}): ContinueReadingRow => ({
  story_id: 's1',
  title: '벚꽃이 필 때',
  illustration_key: null,
  text_language_code: 'ko',
  level_name: 'Sơ cấp 2',
  chapter_id: 'c3',
  ratio: 1,
  read_chapter_ids: '["c1","c2","c3"]',
  chapter_number: 3,
  chapter_count: 12,
  last_chapter_id: 'c12',
  ...overrides,
})

describe('toContinueReading', () => {
  it('carries the chosen picture of the clay cover, a value outside the set as null (ADR 0009)', () => {
    expect(toContinueReading(row({ illustration_key: 4 })).illustrationKey).toBe(4)
    expect(toContinueReading(row({ illustration_key: 0 })).illustrationKey).toBeNull()
  })

  it('says where the reader is: the chapter number of the published chapters and the share read so far', () => {
    expect(toContinueReading(row())).toEqual({
      storyId: 's1',
      title: '벚꽃이 필 때',
      coverAssetId: null,
      illustrationKey: null,
      titleLang: 'ko',
      level: 'Sơ cấp 2',
      chapterId: 'c3',
      chapterNumber: 3,
      chapterCount: 12,
      percent: 25,
      isFinished: false,
    })
  })

  it('carries the time the story was last read when the row has it, for ordering with ebooks on Home', () => {
    expect(toContinueReading(row({ read_at: '2026-12-16T08:00:00.000Z' })).readAt).toBe('2026-12-16T08:00:00.000Z')
    expect(toContinueReading(row({ read_at: null }))).not.toHaveProperty('readAt')
  })

  it('counts the open chapter by the share of it read', () => {
    expect(toContinueReading(row({ ratio: 0.5, read_chapter_ids: '["c1","c2"]' })).percent).toBe(21)
    expect(toContinueReading(row({ chapter_number: 1, ratio: 0, read_chapter_ids: '[]' })).percent).toBe(0)
  })

  it('counts a read chapter whole, wherever the learner is in it now (STY-13)', () => {
    expect(toContinueReading(row({ ratio: 0.1 })).percent).toBe(25)
  })

  it('is read to the end once the last chapter is read, and only then at 100', () => {
    const last = toContinueReading(row({ chapter_id: 'c12', chapter_number: 12, ratio: 1, read_chapter_ids: '["c12"]' }))
    expect(last.isFinished).toBe(true)
    expect(last.percent).toBe(100)
    const almost = toContinueReading(row({ chapter_id: 'c12', chapter_number: 12, ratio: 1, read_chapter_ids: '["c11"]' }))
    expect(almost.isFinished).toBe(false)
    expect(almost.percent).toBe(99)
  })

  it('falls back when a language, a level or a count is missing', () => {
    const story = toContinueReading(row({ text_language_code: null, level_name: null, chapter_count: 0, chapter_number: 0, read_chapter_ids: 'oops' }))
    expect(story.titleLang).toBe('')
    expect(story.level).toBeNull()
    expect(story.percent).toBe(0)
    expect(story.isFinished).toBe(false)
  })
})
