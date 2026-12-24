import { describe, expect, it } from 'vitest'

import { parseReadSearch, storyFilterOf, withKind, withLevel, withoutFilters, withStoryFilter, withTab } from './read-search'

describe('the address of the Read page', () => {
  it('keeps known values and drops malformed ones', () => {
    expect(parseReadSearch({ tab: 'library', kind: 'story', level: 'Sơ cấp 1', q: 'rồng', lang: '7', tag: 't1', learnable: 'true' })).toEqual({
      tab: 'library', kind: 'story', level: 'Sơ cấp 1', q: 'rồng', lang: 7, tag: 't1', learnable: true,
    })
    expect(parseReadSearch({ tab: 'other', kind: 'film', level: ' ', q: '  ', lang: 'x', learnable: 'no', extra: 1 })).toEqual({})
  })

  it('applies the story filters only when stories are chosen, where their control is on screen', () => {
    expect(storyFilterOf({ kind: 'story', q: 'a', lang: 3, learnable: true })).toEqual({ query: 'a', languageId: 3, tagId: null, learnableOnly: true })
    expect(storyFilterOf({ q: 'a', tag: 't1', learnable: true })).toEqual({ query: '', languageId: null, tagId: null, learnableOnly: false })
  })

  it('keeps the tab and the level when the kind changes, and drops the story filters', () => {
    const search = { tab: 'library', kind: 'story', level: 'Sơ cấp 1', q: 'a', learnable: true } as const
    expect(withKind(search, 'book')).toEqual({ tab: 'library', kind: 'book', level: 'Sơ cấp 1' })
    expect(withKind(search, null)).toEqual({ tab: 'library', level: 'Sơ cấp 1' })
  })

  it('changes one part of the address and leaves the others', () => {
    expect(withLevel({ kind: 'book', level: 'A' }, null)).toEqual({ kind: 'book' })
    expect(withLevel({ kind: 'book' }, 'B')).toEqual({ kind: 'book', level: 'B' })
    expect(withTab({ kind: 'book' }, 'library')).toEqual({ kind: 'book', tab: 'library' })
    expect(withTab({ kind: 'book', tab: 'library' }, 'discover')).toEqual({ kind: 'book' })
    expect(withStoryFilter({ tab: 'library', kind: 'story', q: 'old' }, { query: 'new', languageId: null, tagId: 't1', learnableOnly: false })).toEqual({
      tab: 'library', kind: 'story', q: 'new', tag: 't1',
    })
    expect(withoutFilters({ tab: 'library', kind: 'story', level: 'A', q: 'a' })).toEqual({ tab: 'library' })
  })
})
