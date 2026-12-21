import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { StreakDay, StreakIcon } from './streak'

describe('StreakIcon and StreakDay', () => {
  it('are decorative violet marks (the text next to them names the streak and the day), with no second accent colour', () => {
    const { container } = renderWithIntl(
      <>
        <StreakIcon />
        <StreakDay />
      </>,
    )
    const [icon, day] = [...container.querySelectorAll('svg')]
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(day).toHaveAttribute('aria-hidden', 'true')
    expect(icon?.querySelector('path')).toHaveClass('fill-link')
    expect(day?.querySelector('circle')).toHaveClass('fill-primary')
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,6}/i)
  })

  it('marks a studied day with a tick as well as the colour (WCAG 1.4.1)', () => {
    const { container } = renderWithIntl(<StreakDay />)
    expect(container.querySelector('path')).toHaveClass('stroke-primary-foreground')
  })
})
