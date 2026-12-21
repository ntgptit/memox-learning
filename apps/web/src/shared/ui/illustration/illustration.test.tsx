import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { Illustration } from './illustration'

describe('Illustration', () => {
  it('is a decorative clay picture drawn with the clay tokens only (no fixed colour, so it turns with the mode)', () => {
    const { container } = renderWithIntl(<Illustration kind="done" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('data-kind', 'done')
    expect(container.innerHTML).not.toMatch(/#[0-9a-f]{3,6}\b/i)
    expect(container.innerHTML).toMatch(/var\(--clay-/)
  })

  it('gives every picture its own gradients, so two on one page do not share them', () => {
    const { container } = renderWithIntl(
      <>
        <Illustration kind="done" />
        <Illustration kind="done" />
      </>,
    )
    const ids = [...container.querySelectorAll('linearGradient')].map((gradient) => gradient.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toHaveLength(8)
  })
})
