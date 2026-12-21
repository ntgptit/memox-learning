import { describe, expect, it } from 'vitest'

import { slugify, sourceProblems, tagProblems } from './content-draft'

describe('slugify', () => {
  it('makes an ASCII slug, dropping accents', () => {
    expect(slugify('Du lịch & Đời sống')).toBe('du-lich-doi-song')
    expect(slugify('  TOPIK II  ')).toBe('topik-ii')
    expect(slugify('한국어')).toBe('')
  })
})

describe('tagProblems', () => {
  const ok = { id: null, kind: 'topic' as const, slug: 'travel', name: 'Travel', sortOrder: 0 }
  it('accepts a valid draft', () => expect(tagProblems(ok)).toEqual([]))
  it('flags an empty name and a bad slug', () => {
    expect(tagProblems({ ...ok, name: '  ', slug: 'Bad Slug' })).toEqual(['name', 'slug'])
    expect(tagProblems({ ...ok, slug: 'a--b' })).toEqual(['slug'])
  })
})

describe('sourceProblems', () => {
  const ok = { id: null, name: 'Team', author: '', url: '', license: 'self_authored' as const, licenseNote: '' }
  it('accepts a self-authored source with no link', () => expect(sourceProblems(ok)).toEqual([]))
  it('needs a proof note for a licensed source and an http(s) link when a link is given', () => {
    expect(sourceProblems({ ...ok, license: 'licensed' })).toEqual(['licenseNote'])
    expect(sourceProblems({ ...ok, license: 'licensed', licenseNote: 'Contract 1' })).toEqual([])
    expect(sourceProblems({ ...ok, url: 'ftp://x' })).toEqual(['url'])
    expect(sourceProblems({ ...ok, name: '' })).toEqual(['name'])
  })
})
