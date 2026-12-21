import { describe, expect, it } from 'vitest'

import { mergeReadingItems } from './home-reading-items'

describe('mergeReadingItems', () => {
  it('interleaves stories and ebooks by the time they were last read, newest first', () => {
    const stories = [
      { storyId: 's-today', readAt: '2026-12-16T08:00:00.000Z' },
      { storyId: 's-old', readAt: '2026-11-01T08:00:00.000Z' },
    ]
    const ebooks = [
      { ebookId: 'e-yesterday', readAt: '2026-12-15T08:00:00.000Z' },
      { ebookId: 'e-month', readAt: '2026-11-20T08:00:00.000Z' },
    ]
    expect(mergeReadingItems(stories, ebooks).map((item) => `${item.kind}:${item.id}`)).toEqual([
      'story:s-today',
      'ebook:e-yesterday',
      'ebook:e-month',
      'story:s-old',
    ])
  })

  it('breaks ties by id, puts items without a timestamp last, and cuts the merged list once', () => {
    const stories = [{ storyId: 'b' , readAt: '2026-12-16T08:00:00.000Z' }, { storyId: 'none' }]
    const ebooks = [{ ebookId: 'a', readAt: '2026-12-16T08:00:00.000Z' }]
    expect(mergeReadingItems(stories, ebooks).map((item) => item.id)).toEqual(['a', 'b', 'none'])
    expect(mergeReadingItems(stories, ebooks, 2).map((item) => item.id)).toEqual(['a', 'b'])
  })

  it('carries the original row for each kind', () => {
    const [item] = mergeReadingItems([], [{ ebookId: 'e1', readAt: '2026-12-16T08:00:00.000Z' }])
    expect(item).toEqual({ kind: 'ebook', id: 'e1', readAt: '2026-12-16T08:00:00.000Z', ebook: { ebookId: 'e1', readAt: '2026-12-16T08:00:00.000Z' } })
  })
})
