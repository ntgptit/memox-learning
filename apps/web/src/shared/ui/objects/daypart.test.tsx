import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { DaypartIcon, type Daypart } from './daypart'

const PARTS: readonly Daypart[] = ['morning', 'afternoon', 'evening', 'night']

describe('DaypartIcon (ADR 0012)', () => {
  it.each(PARTS)('draws %s with the still-life tokens only, no gradient', (part) => {
    const { container } = renderWithIntl(<DaypartIcon part={part} />)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('data-daypart', part)
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg.querySelector('linearGradient, filter, text')).toBeNull()
    const paints = [...svg.querySelectorAll('path')].map((path) => path.getAttribute('stroke') ?? path.getAttribute('fill'))
    expect(paints.length).toBeGreaterThanOrEqual(3)
    for (const paint of paints) expect(paint).toMatch(/^var\(--still-[\w-]+\)$/)
  })
})
