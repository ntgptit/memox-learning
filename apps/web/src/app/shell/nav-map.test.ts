import { describe, expect, it } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { areaOfPage, LEARNER_AREAS, PAGE_TITLE, rootAreaOf, topBarAreas } from './nav-map'

describe('the learner site map', () => {
  it('has the same five areas in the top bar and the phone tabs, and Giảng dạy only for a teacher', () => {
    expect(LEARNER_AREAS.map((area) => MESSAGES.vi[area.label])).toEqual(['Học', 'Bộ thẻ', 'Luyện thi', 'Đọc', 'Lớp học'])
    expect(topBarAreas(false)).toEqual(LEARNER_AREAS)
    expect(topBarAreas(true).at(-1)?.id).toBe('teach')
  })

  it('lights the area a page belongs to, and none for the avatar menu pages', () => {
    expect(areaOfPage('stats')).toBe('study')
    expect(areaOfPage('library')).toBe('decks')
    expect(areaOfPage('examHistory')).toBe('exams')
    expect(areaOfPage('read')).toBe('read')
    expect(areaOfPage('ebooks')).toBe('read')
    expect(areaOfPage('stories')).toBe('read')
    expect(areaOfPage('myClasses')).toBe('classes')
    expect(areaOfPage('myExams')).toBe('teach')
    expect(areaOfPage('settings')).toBeNull()
    expect(areaOfPage(undefined)).toBeNull()
  })

  it('names every page in both languages', () => {
    for (const id of Object.values(PAGE_TITLE)) {
      expect(MESSAGES.vi[id]).not.toBe('')
      expect(MESSAGES.en[id]).not.toBe('')
    }
  })

  it('knows an area root from a page below it', () => {
    expect(rootAreaOf('/decks')?.id).toBe('decks')
    expect(rootAreaOf('/decks/')?.id).toBe('decks')
    expect(rootAreaOf('/read')?.id).toBe('read')
    expect(rootAreaOf('/ebooks/eb-1')).toBeNull()
    expect(rootAreaOf('/curated')?.id).toBe('decks')
    expect(rootAreaOf('/curated/')?.id).toBe('decks')
    expect(rootAreaOf('/curated/abc')).toBeNull()
    expect(rootAreaOf('/decks/abc')).toBeNull()
    expect(rootAreaOf('/settings')).toBeNull()
  })
})
