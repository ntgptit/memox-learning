import { describe, expect, it } from 'vitest'

import { NO_FILTER } from './story-catalogue'
import { filterOfSearch, parseCatalogueSearch, searchOf } from './story-catalogue-search'

describe('catalogue search', () => {
  it('keeps known values and drops malformed ones', () => {
    expect(parseCatalogueSearch({ tab: 'library', q: 'rồng', lang: '7', level: 'l1', tag: 't1', learnable: 'true' })).toEqual({
      tab: 'library', q: 'rồng', lang: 7, level: 'l1', tag: 't1', learnable: true,
    })
    expect(parseCatalogueSearch({ tab: 'other', q: '  ', lang: 'x', learnable: 'no', extra: 1 })).toEqual({})
  })

  it('turns the search into a filter and back, leaving defaults out', () => {
    const filter = filterOfSearch({ q: 'a', lang: 3, learnable: true })
    expect(filter).toEqual({ ...NO_FILTER, query: 'a', languageId: 3, learnableOnly: true })
    expect(searchOf('all', filter)).toEqual({ q: 'a', lang: 3, learnable: true })
    expect(searchOf('library', NO_FILTER)).toEqual({ tab: 'library' })
  })
})
