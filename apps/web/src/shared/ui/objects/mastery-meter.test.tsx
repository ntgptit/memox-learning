import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { CaptionedMasteryMeter, MasteryMeter } from './mastery-meter'

const filledOf = (meter: HTMLElement) => meter.querySelectorAll('[data-filled]').length

describe('MasteryMeter', () => {
  it('is one image named by the screen, five segments with as many filled as the card has steps', () => {
    renderWithIntl(<MasteryMeter steps={3} label="3 nấc" />)
    const meter = screen.getByRole('img', { name: '3 nấc' })
    expect(meter.children).toHaveLength(5)
    expect(filledOf(meter)).toBe(3)
  })

  it.each([
    [0, 0],
    [5, 5],
    [7, 5],
    [-1, 0],
    [2.9, 2],
  ])('draws %s steps as %s filled segments (0 and 5 are the ends, anything outside is clamped)', (steps, filled) => {
    renderWithIntl(<MasteryMeter steps={steps} label="nấc" />)
    expect(filledOf(screen.getByRole('img', { name: 'nấc' }))).toBe(filled)
  })

  it('rings every empty segment so it shows against the page', () => {
    renderWithIntl(<MasteryMeter steps={1} label="1 nấc" />)
    const empty = [...screen.getByRole('img', { name: '1 nấc' }).children].filter((segment) => !segment.hasAttribute('data-filled'))
    expect(empty).toHaveLength(4)
    for (const segment of empty) expect(segment).toHaveClass('border', 'border-subtle-foreground', 'bg-track')
  })

  it('captions the bar with its steps in visible words, the image still named once for a screen reader (UI-C-003)', () => {
    const { container } = renderWithIntl(<CaptionedMasteryMeter steps={3} label="Mức thuộc 3 nấc" caption="3 nấc" size="sm" />)
    const meter = screen.getByRole('img', { name: 'Mức thuộc 3 nấc' })
    expect(filledOf(meter)).toBe(3)
    const caption = screen.getByText('3 nấc')
    expect(caption).toBeVisible()
    expect(caption).toHaveAttribute('aria-hidden', 'true')
    expect(container.textContent).toBe('3 nấc')
  })
})
