import { describe, expect, it } from 'vitest'

import { restoresScroll } from './scroll-restoration'

describe('restoresScroll', () => {
  it('leaves the story reader to its own reading anchor and restores every other page', () => {
    expect(restoresScroll({ location: { pathname: '/stories/s1/chapters/c1' } })).toBe(false)
    expect(restoresScroll({ location: { pathname: '/stories/s1/chapters/c1/' } })).toBe(false)
    expect(restoresScroll({ location: { pathname: '/stories/s1' } })).toBe(true)
    expect(restoresScroll({ location: { pathname: '/decks' } })).toBe(true)
  })
})
