import { describe, expect, it } from 'vitest'

import { filterCatalogue, foldForSearch, NO_FILTER, toStorySummary, type StoryCatalogueRow } from './story-catalogue'

function row(partial: Partial<StoryCatalogueRow>): StoryCatalogueRow {
  return {
    id: 's1',
    title: 'Truyện cổ',
    description: '',
    cover_asset_id: null,
    illustration_key: null,
    text_language_id: 5,
    level_tag_id: null,
    is_learnable: 0,
    is_completed: 0,
    first_published_at: null,
    updated_at: null,
    chapter_count: 2,
    tag_ids: '["t1"]',
    in_library: 1,
    like_count: null,
    ...partial,
  }
}

describe('toStorySummary', () => {
  it('keeps the chosen picture of the clay cover, and a value outside the set as null (ADR 0009)', () => {
    expect(toStorySummary(row({ illustration_key: 21 })).illustrationKey).toBe(21)
    expect(toStorySummary(row({ illustration_key: null })).illustrationKey).toBeNull()
    expect(toStorySummary(row({ illustration_key: 31 })).illustrationKey).toBeNull()
  })

  it('turns flags and tag JSON into values', () => {
    expect(toStorySummary(row({ is_learnable: 1 }))).toMatchObject({ isLearnable: true, isCompleted: false, inLibrary: true, tagIds: ['t1'] })
    expect(toStorySummary(row({ tag_ids: 'oops' })).tagIds).toEqual([])
    expect(toStorySummary(row({})).likeCount).toBe(0)
    expect(toStorySummary(row({ like_count: 12 })).likeCount).toBe(12)
  })
})

describe('filterCatalogue', () => {
  const stories = [
    toStorySummary(row({ id: 'a', title: 'Truyện cổ', level_tag_id: 'l1', is_learnable: 1 })),
    toStorySummary(row({ id: 'b', title: 'Morning', description: 'Đường về nhà', text_language_id: 9, tag_ids: '["t2"]' })),
  ]

  it('searches title and description without accents or case', () => {
    expect(filterCatalogue(stories, { ...NO_FILTER, query: 'truyen' }).map((story) => story.id)).toEqual(['a'])
    expect(filterCatalogue(stories, { ...NO_FILTER, query: ' duong ' }).map((story) => story.id)).toEqual(['b'])
  })

  it('applies language, level and learnable filters together', () => {
    expect(filterCatalogue(stories, { ...NO_FILTER, languageId: 9 }).map((story) => story.id)).toEqual(['b'])
    expect(filterCatalogue(stories, { ...NO_FILTER, levelTagId: 'l1', learnableOnly: true }).map((story) => story.id)).toEqual(['a'])
    expect(filterCatalogue(stories, NO_FILTER)).toHaveLength(2)
    expect(filterCatalogue(stories, { ...NO_FILTER, tagId: 't2' }).map((story) => story.id)).toEqual(['b'])
  })

  it('folds Vietnamese d and combining marks', () => {
    expect(foldForSearch('Đà Lạt CAFÉ')).toBe('da lat cafe')
  })
})
