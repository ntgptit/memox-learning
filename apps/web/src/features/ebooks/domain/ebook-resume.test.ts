import { describe, expect, it } from 'vitest'

import { pickResumeEvent, readableChapterIdsOf, resolveDetailResume } from './ebook-resume'

describe('ebook-resume', () => {
  const readable = readableChapterIdsOf([
    { id: 'ch-a', publishedRevisionId: 'rev-a' },
    { id: 'ch-b', publishedRevisionId: 'rev-b' },
    { id: 'ch-draft', publishedRevisionId: null },
  ])

  it('only treats chapters with a published revision as readable', () => {
    expect([...readable].sort()).toEqual(['ch-a', 'ch-b'])
  })

  it('skips events on hidden or unpublished chapters and keeps the newest readable one', () => {
    expect(
      pickResumeEvent(
        [
          { chapterId: 'ch-gone', readAt: '2026-12-16T00:00:00.000Z', source: 'book' },
          { chapterId: 'ch-draft', readAt: '2026-12-15T00:00:00.000Z', source: 'chapter' },
          { chapterId: 'ch-a', readAt: '2026-12-12T00:00:00.000Z', source: 'chapter' },
          { chapterId: 'ch-b', readAt: null, updatedAt: '2026-12-13T00:00:00.000Z', source: 'chapter' },
        ],
        readable,
      ),
    ).toEqual({ chapterId: 'ch-b', readAt: '2026-12-13T00:00:00.000Z' })
  })

  it('prefers book progress over chapter progress on the same timestamp and returns null when nothing is readable', () => {
    expect(
      pickResumeEvent(
        [
          { chapterId: 'ch-a', readAt: '2026-12-12T00:00:00.000Z', source: 'chapter' },
          { chapterId: 'ch-b', readAt: '2026-12-12T00:00:00.000Z', source: 'book' },
        ],
        readable,
      )?.chapterId,
    ).toBe('ch-b')
    expect(pickResumeEvent([{ chapterId: null, readAt: '2026-12-12T00:00:00.000Z', source: 'book' }], readable)).toBeNull()
  })

  it('resumes the detail CTA at the filtered lastChapterId even when it is not the first chapter', () => {
    const chapters = [{ id: 'ch-c' }, { id: 'ch-a' }]
    expect(resolveDetailResume({ ebook: { lastChapterId: 'ch-a' }, chapters })).toEqual({ chapterId: 'ch-a', isResuming: true })
    expect(resolveDetailResume({ ebook: { lastChapterId: 'ch-b-hidden' }, chapters })).toEqual({ chapterId: 'ch-c', isResuming: false })
    expect(resolveDetailResume({ ebook: { lastChapterId: null }, chapters: [] })).toEqual({ chapterId: null, isResuming: false })
    expect(resolveDetailResume(null)).toEqual({ chapterId: null, isResuming: false })
  })
})
