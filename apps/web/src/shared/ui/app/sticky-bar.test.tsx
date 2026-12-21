import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { StickyBar } from './sticky-bar'

describe('StickyBar', () => {
  it('stays at the top over the page, on the page colour with a line under it (kit.css .rbar)', () => {
    renderWithIntl(<StickyBar aria-label="Thanh đọc">x</StickyBar>)
    const bar = screen.getByRole('banner', { name: 'Thanh đọc' })
    expect(bar).toHaveClass('sticky', 'top-0', 'z-30', 'bg-background', 'border-b', 'border-border')
    expect(bar).toHaveAttribute('data-side', 'top')
  })

  it('stays at the bottom with the line above it', () => {
    renderWithIntl(<StickyBar side="bottom">x</StickyBar>)
    const bar = screen.getByRole('banner')
    expect(bar).toHaveClass('sticky', 'bottom-0', 'border-t')
    expect(bar).not.toHaveClass('top-0')
  })

  it('takes layout classes last', () => {
    renderWithIntl(<StickyBar className="pt-safe">x</StickyBar>)
    expect(screen.getByRole('banner')).toHaveClass('pt-safe')
  })
})
