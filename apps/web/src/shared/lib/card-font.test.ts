import { describe, expect, it } from 'vitest'

import { cardFontModifierOf, cardFontOffsetPx, clampCardFontModifier, isCardFontModifiers, withCardFontModifier } from './card-font'

describe('card font modifier', () => {
  it('leaves the designed size at the default modifier and steps 2 px per unit', () => {
    expect(cardFontOffsetPx(3)).toBe(0)
    expect(cardFontOffsetPx(5)).toBe(4)
    expect(cardFontOffsetPx(10)).toBe(14)
    expect(cardFontOffsetPx(-5)).toBe(-16)
  })

  it('reads a stored value outside -5..10 as the nearest allowed one (BR-GSES-025)', () => {
    expect(clampCardFontModifier(14)).toBe(10)
    expect(clampCardFontModifier(-9)).toBe(-5)
    expect(clampCardFontModifier(2.6)).toBe(3)
    expect(clampCardFontModifier(Number.NaN)).toBe(3)
  })

  it('gives a language without an entry the default and ignores the case of the language code', () => {
    expect(cardFontModifierOf({}, 'en')).toBe(3)
    expect(cardFontModifierOf({ ko: 7 }, 'KO')).toBe(7)
    expect(cardFontModifierOf({ ko: 14 }, 'ko')).toBe(10)
  })

  it('sets one language and keeps the others', () => {
    const before = { en: 4 }
    const after = withCardFontModifier(before, 'KO', 12)
    expect(after).toEqual({ en: 4, ko: 10 })
    expect(before).toEqual({ en: 4 })
  })
})

describe('isCardFontModifiers', () => {
  it('accepts a map of language code to number, also one outside the range', () => {
    expect(isCardFontModifiers({})).toBe(true)
    expect(isCardFontModifiers({ en: 4, ko: 14 })).toBe(true)
  })

  it('rejects anything else, so a damaged value falls back to the defaults', () => {
    for (const bad of [null, 3, 'en:3', ['en'], { en: '4' }, { en: null }, { '': 1 }]) expect(isCardFontModifiers(bad)).toBe(false)
  })
})
