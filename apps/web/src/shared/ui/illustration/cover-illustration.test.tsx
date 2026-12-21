import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { ILLUSTRATION_KEYS, illustrationKeyOf } from '@/shared/lib/illustration-key'

import { CoverIllustration } from './cover-illustration'
import { COVER_ILLUSTRATIONS } from './cover-illustration-set'
import { EMPTY_STATE_ILLUSTRATION } from './empty-state-illustration'

const keyOf = (container: HTMLElement) => Number(container.querySelector('[data-slot="cover-illustration"]')?.getAttribute('data-key'))

describe('CoverIllustration (ADR 0008, 24.N4)', () => {
  it('has a picture and a name for every key 1 to 30', () => {
    expect(Object.keys(COVER_ILLUSTRATIONS).map(Number)).toEqual(ILLUSTRATION_KEYS)
  })

  it.each(ILLUSTRATION_KEYS)('draws picture %s with the clay tokens only, no fixed colour, no text, no filter', (key) => {
    const { container } = renderWithIntl(<CoverIllustration illustrationKey={key} seed="x" />)
    expect(keyOf(container)).toBe(key)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg.innerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(/i)
    expect(svg.querySelector('text, filter, image')).toBeNull()
    expect(svg.querySelectorAll('linearGradient').length).toBeGreaterThan(0)
  })

  it.each(ILLUSTRATION_KEYS)('draws picture %s on the spot frame grammar', (key) => {
    const { container } = renderWithIntl(<CoverIllustration illustrationKey={key} seed="x" />)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('viewBox', '0 0 140 120')
    expect(svg.querySelector('.ground-shadow')).toHaveAttribute('cy', '107')
    const parts = svg.querySelectorAll('rect, circle, ellipse, path')
    expect(parts.length).toBeGreaterThanOrEqual(10)
    expect(parts.length).toBeLessThanOrEqual(16)
    for (const part of svg.querySelectorAll('[stroke]')) expect(part.getAttribute('stroke')).toBe('var(--clay-line)')
    for (const path of svg.querySelectorAll('path')) expect(path.getAttribute('d')!.match(/[a-z]/gi)!.length).toBeLessThanOrEqual(4)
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

  it('gives every picture its own gradients, so two on one page do not share them', () => {
    const { container } = renderWithIntl(
      <>
        <CoverIllustration illustrationKey={1} seed="a" />
        <CoverIllustration illustrationKey={1} seed="b" />
      </>,
    )
    const ids = [...container.querySelectorAll('linearGradient')].map((gradient) => gradient.id)
    expect(new Set(ids).size).toBe(ids.length)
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
