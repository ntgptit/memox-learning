import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { ProgressRing } from './progress-ring'

const arcOf = (container: HTMLElement) => container.querySelector('[data-slot="progress-ring-value"]')

describe('ProgressRing', () => {
  it('is a decorative ring of r 9 on a 24 box, the track in --rail and the share in --rail-fill (M24 P3)', () => {
    const { container } = renderWithIntl(<ProgressRing value={30} />)
    const svg = container.querySelector('svg')!
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24')
    expect(svg).toHaveClass('size-6')
    expect(container.querySelector('[data-slot="progress-ring-track"]')).toHaveClass('stroke-rail')
    const arc = arcOf(container)!
    expect(arc).toHaveClass('stroke-rail-fill')
    expect(arc).toHaveAttribute('stroke-dasharray', '17.0 56.5')
  })

  it('takes its size from className (the 64 px panel of S06)', () => {
    const { container } = renderWithIntl(<ProgressRing value={100} className="size-16" />)
    expect(container.querySelector('svg')).toHaveClass('size-16')
    expect(container.querySelector('svg')).not.toHaveClass('size-6')
    expect(arcOf(container)).toHaveAttribute('stroke-dasharray', '56.5 56.5')
  })

  it('draws only the track with nothing to divide by or nothing done, and keeps a value inside 0..100', () => {
    expect(arcOf(renderWithIntl(<ProgressRing value={null} />).container)).toBeNull()
    expect(arcOf(renderWithIntl(<ProgressRing value={0} />).container)).toBeNull()
    expect(arcOf(renderWithIntl(<ProgressRing value={140} />).container)).toHaveAttribute('stroke-dasharray', '56.5 56.5')
  })
})
