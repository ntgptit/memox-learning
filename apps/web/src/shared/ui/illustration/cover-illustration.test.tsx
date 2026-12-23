import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { ILLUSTRATION_KEYS, illustrationKeyOf } from '@/shared/lib/illustration-key'

import { CoverIllustration } from './cover-illustration'
import { COVER_ILLUSTRATIONS } from './cover-illustration-set'
import { EMPTY_STATE_ILLUSTRATION } from './empty-state-illustration'

const css = readFileSync(resolve(import.meta.dirname, '../../../index.css'), 'utf8')
const STILL_LIFE_TOKENS = [...new Set([...css.matchAll(/(--still-[\w-]+):/g)].map((match) => `var(${match[1]})`))]

const keyOf = (container: HTMLElement) => Number(container.querySelector('[data-slot="cover-illustration"]')?.getAttribute('data-key'))

describe('CoverIllustration (ADR 0008, 24.N4)', () => {
  it('has a picture and a name for every key 1 to 30', () => {
    expect(Object.keys(COVER_ILLUSTRATIONS).map(Number)).toEqual(ILLUSTRATION_KEYS)
  })

  it.each(ILLUSTRATION_KEYS)('draws picture %s with the still-life tokens only: no fixed colour, gradient, filter or text', (key) => {
    const { container } = renderWithIntl(<CoverIllustration illustrationKey={key} seed="x" />)
    expect(keyOf(container)).toBe(key)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('viewBox', '0 0 140 120')
    expect(svg.querySelector('text, filter, image, linearGradient, radialGradient, [id]')).toBeNull()
    const paints = [...svg.querySelectorAll('[fill], [stroke]')].flatMap((part) => [part.getAttribute('fill'), part.getAttribute('stroke')]).filter((paint) => paint !== null && paint !== 'none')
    expect(paints.length).toBeGreaterThanOrEqual(4)
    for (const paint of paints) expect(STILL_LIFE_TOKENS).toContain(paint)
  })

  it('falls back to the picture of the seed when the key is missing or not one of the thirty', () => {
    for (const key of [null, undefined, 0, 31, 2.5]) {
      const { container, unmount } = renderWithIntl(<CoverIllustration illustrationKey={key} seed="deck-42" />)
      expect(keyOf(container)).toBe(illustrationKeyOf('deck-42'))
      unmount()
    }
  })

  it('is one named image when asked to stand alone', () => {
    renderWithIntl(<CoverIllustration illustrationKey={28} seed="x" named />)
    expect(screen.getByRole('img', { name: 'Cái ô' })).toBeInTheDocument()
  })
})

describe('EMPTY_STATE_ILLUSTRATION', () => {
  it('gives each empty state of the registry one fixed picture of the set', () => {
    const entries = Object.entries(EMPTY_STATE_ILLUSTRATION)
    expect(entries.length).toBeGreaterThan(10)
    for (const [state, key] of entries) {
      expect(state).toMatch(/^ST-C-[A-Z-]+-EMPTY$/)
      expect(ILLUSTRATION_KEYS).toContain(key)
    }
  })
})
