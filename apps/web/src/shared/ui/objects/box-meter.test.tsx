import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { BoxMeter, CaptionedBoxMeter } from './box-meter'

const filledOf = (meter: HTMLElement) => meter.querySelectorAll('[data-filled]').length

describe('BoxMeter', () => {
  it('is one image named by the screen, one segment for each box with as many filled as the card has climbed', () => {
    renderWithIntl(<BoxMeter filled={3} total={7} label="Hộp 3/7" />)
    const meter = screen.getByRole('img', { name: 'Hộp 3/7' })
    expect(meter.children).toHaveLength(7)
    expect(filledOf(meter)).toBe(3)
  })

  it.each([0, 1, 2, 3, 4, 5, 6, 7])('fills %s segments for that box, so every box looks different', (filled) => {
    renderWithIntl(<BoxMeter filled={filled} total={7} label="hộp" />)
    expect(filledOf(screen.getByRole('img', { name: 'hộp' }))).toBe(filled)
  })

  it('rings every empty segment so it shows against the page', () => {
    renderWithIntl(<BoxMeter filled={1} total={7} label="Hộp 1/7" />)
    const empty = [...screen.getByRole('img', { name: 'Hộp 1/7' }).children].filter((segment) => !segment.hasAttribute('data-filled'))
    expect(empty).toHaveLength(6)
    for (const segment of empty) expect(segment).toHaveClass('border', 'border-subtle-foreground', 'bg-rail')
  })

  it('takes the success tone only when the card is learned, which tells it from box 7', () => {
    renderWithIntl(
      <>
        <BoxMeter filled={7} total={7} label="Hộp 7/7" />
        <BoxMeter filled={7} total={7} learned label="Đã thuộc" />
      </>,
    )
    expect(screen.getByRole('img', { name: 'Hộp 7/7' }).children[0]).toHaveClass('bg-rail-fill')
    expect(screen.getByRole('img', { name: 'Đã thuộc' }).children[0]).toHaveClass('bg-success')
  })

  it('captions the bar in visible words, the image still named once for a screen reader (UI-C-003)', () => {
    const { container } = renderWithIntl(<CaptionedBoxMeter filled={3} total={7} label="Hộp 3/7" caption="3/7" size="sm" />)
    expect(filledOf(screen.getByRole('img', { name: 'Hộp 3/7' }))).toBe(3)
    const caption = screen.getByText('3/7')
    expect(caption).toBeVisible()
    expect(caption).toHaveAttribute('aria-hidden', 'true')
    expect(container.textContent).toBe('3/7')
  })
})
