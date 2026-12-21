import { describe, expect, it } from 'vitest'

import { encodeEntityFilter, entityBelongsToModule, isValidEntityFilter, parseEntityFilter, runBoundedQueue } from './media-context'

describe('media-context', () => {
  const id = '10000000-0000-4000-8000-000000000001'

  it('encodes and parses valid entity filters and rejects invalid ones', () => {
    const encoded = encodeEntityFilter('story_chapter', id)
    expect(encoded).toBe(`story_chapter:${id}`)
    expect(parseEntityFilter(encoded)).toEqual({ entityType: 'story_chapter', entityId: id })
    expect(isValidEntityFilter(encoded)).toBe(true)
    expect(parseEntityFilter('bogus:' + id)).toBeNull()
    expect(parseEntityFilter('story:not-a-uuid')).toBeNull()
    expect(parseEntityFilter('')).toBeNull()
    expect(isValidEntityFilter('story:123')).toBe(false)
  })

  it('checks module ownership for entity types', () => {
    expect(entityBelongsToModule('exam', 'exams')).toBe(true)
    expect(entityBelongsToModule('story_chapter', 'stories')).toBe(true)
    expect(entityBelongsToModule('ebook_chapter', 'ebooks')).toBe(true)
    expect(entityBelongsToModule('story', 'exams')).toBe(false)
  })

  it('bounds concurrency in runBoundedQueue and settles both successes and failures', async () => {
    let active = 0
    let maxActive = 0
    const results = await runBoundedQueue([1, 2, 3, 4, 5, 6, 7], 3, async (item) => {
      active++
      maxActive = Math.max(maxActive, active)
      await new Promise((resolve) => setTimeout(resolve, 5))
      active--
      if (item === 4) throw new Error('boom')
      return item * 10
    })
    expect(maxActive).toBeLessThanOrEqual(3)
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(6)
    expect(results[3]?.status).toBe('rejected')
  })
})
