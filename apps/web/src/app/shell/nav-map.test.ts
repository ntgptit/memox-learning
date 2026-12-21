import { describe, expect, it } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { areaOfPage, LEARNER_AREAS, PAGE_TITLE, PHONE_TAB_AREAS, phoneTabAreas, phoneTabOf, READ_AREA, rootAreaOf, topBarAreas } from './nav-map'

describe('the learner site map', () => {
  it('has the six learner areas in the top bar, five tabs on a phone, and Giảng dạy only for a teacher', () => {
    expect(LEARNER_AREAS.map((area) => MESSAGES.vi[area.label])).toEqual(['Học', 'Bộ thẻ', 'Luyện thi', 'Sách', 'Truyện', 'Lớp học'])
    expect(PHONE_TAB_AREAS.map((area) => MESSAGES.vi[area.label])).toEqual(['Học', 'Bộ thẻ', 'Luyện thi', 'Đọc', 'Lớp học'])
    expect(topBarAreas(false)).toHaveLength(6)
    expect(topBarAreas(true).at(-1)?.id).toBe('teach')
  })

  it('joins books and stories into one Read tab that opens the hub read last', () => {
    expect(PHONE_TAB_AREAS.map((area) => area.id)).toEqual(['study', 'decks', 'exams', 'read', 'classes'])
    expect(READ_AREA.to).toBe('/ebooks')
    expect(phoneTabAreas('/stories').find((area) => area.id === 'read')?.to).toBe('/stories')
    expect(phoneTabAreas('/ebooks').find((area) => area.id === 'read')?.to).toBe('/ebooks')
    expect(phoneTabOf('ebooks')).toBe('read')
    expect(phoneTabOf('stories')).toBe('read')
    expect(phoneTabOf('decks')).toBe('decks')
    expect(phoneTabOf('teach')).toBe('teach')
    expect(phoneTabOf(null)).toBeNull()
  })

  it('lights the area a page belongs to, and none for the avatar menu pages', () => {
    expect(areaOfPage('stats')).toBe('study')
    expect(areaOfPage('library')).toBe('decks')
    expect(areaOfPage('examHistory')).toBe('exams')
    expect(areaOfPage('ebooks')).toBe('ebooks')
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
    expect(rootAreaOf('/ebooks')?.id).toBe('ebooks')
    expect(rootAreaOf('/ebooks/eb-1')).toBeNull()
    expect(rootAreaOf('/curated')?.id).toBe('decks')
    expect(rootAreaOf('/curated/')?.id).toBe('decks')
    expect(rootAreaOf('/curated/abc')).toBeNull()
    expect(rootAreaOf('/decks/abc')).toBeNull()
    expect(rootAreaOf('/settings')).toBeNull()
  })
})
