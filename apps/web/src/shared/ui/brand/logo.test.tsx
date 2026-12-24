import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import logoMarkSource from './assets/logo-mark.svg?raw'
import { Logo, LogoMark, LogoMonogram } from './logo'

const pathOf = (svg: string) => /<path d="([^"]+)"/.exec(svg)?.[1]
const strokeOf = (svg: string) => /<path [^>]*stroke-width="([^"]+)"/.exec(svg)?.[1]

describe('LogoMark', () => {
  it('draws the approved MX monogram of the source SVG, cut out of a tile in one colour', () => {
    const { container } = renderWithIntl(<LogoMark />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg?.querySelector('mask path')).toHaveAttribute('d', pathOf(logoMarkSource))
    expect(svg?.querySelector('mask path')).toHaveAttribute('stroke-width', strokeOf(logoMarkSource))
    expect(svg?.querySelector('rect[mask]')).toHaveAttribute('fill', 'currentColor')
    expect(container.querySelector('linearGradient, radialGradient, filter')).toBeNull()
  })

  it('gives every mark its own mask, so two logos on one page do not share a cut-out', () => {
    const { container } = renderWithIntl(
      <>
        <LogoMark />
        <LogoMark />
      </>,
    )
    const ids = [...container.querySelectorAll('mask')].map((mask) => mask.id)
    expect(new Set(ids).size).toBe(2)
    for (const [index, rect] of [...container.querySelectorAll('rect[mask]')].entries()) expect(rect).toHaveAttribute('mask', `url(#${ids[index]})`)
  })
})

describe('LogoMonogram', () => {
  it('draws the strokes of the same MX monogram in the colour of the text around it, with no tile, as decoration', () => {
    const { container } = renderWithIntl(<LogoMonogram className="opacity-5" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveClass('opacity-5')
    expect(svg?.querySelector('rect, mask')).toBeNull()
    expect(svg?.querySelector('path')).toHaveAttribute('d', pathOf(logoMarkSource))
    expect(svg?.querySelector('path')).toHaveAttribute('stroke-width', strokeOf(logoMarkSource))
    expect(svg?.querySelector('path')).toHaveAttribute('stroke', 'currentColor')
    expect(svg?.querySelector('path')).toHaveAttribute('fill', 'none')
  })
})

describe('Logo', () => {
  it('is the mark and the wordmark "MemoX", decorative when the link around it carries the name', () => {
    const { container } = renderWithIntl(<Logo />)
    const logo = container.querySelector('[data-slot="logo"]')
    expect(logo).toHaveAttribute('aria-hidden', 'true')
    expect(logo).toHaveTextContent('MemoX')
    expect(logo?.querySelector('svg')).not.toBeNull()
  })

  it('is one image with the given name when it stands alone', () => {
    renderWithIntl(<Logo label="MemoX" />)
    expect(screen.getByRole('img', { name: 'MemoX' })).toHaveTextContent('MemoX')
  })

  it('stresses the X in the logo colour on a page, and draws all of it in the button text colour on the brand violet', () => {
    const { container } = renderWithIntl(
      <>
        <Logo />
        <Logo tone="inverse" />
      </>,
    )
    const [brand, inverse] = [...container.querySelectorAll('[data-slot="logo"]')]
    expect(brand).toHaveAttribute('data-tone', 'brand')
    expect(brand?.querySelector('[data-slot="logo-accent"]')).toHaveTextContent('X')
    expect(brand?.querySelector('[data-slot="logo-accent"]')).toHaveClass('text-logo')
    expect(inverse).toHaveAttribute('data-tone', 'inverse')
    expect(inverse).toHaveClass('text-primary-foreground')
    expect(inverse?.querySelector('[data-slot="logo-accent"]')).not.toHaveClass('text-logo')
  })
  it('passes a data-part to its root, so the SP suite can pair it with the concept (docs/runbooks/screen-compare.md)', () => {
    const { container } = renderWithIntl(<Logo label="MemoX" data-part="authbox/authl/logo" />)
    expect(container.querySelector('[data-slot="logo"]')).toHaveAttribute('data-part', 'authbox/authl/logo')
  })
})
