import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { SectionSurface } from './section-surface'
import { sectionSurfaceClassName } from './section-surface-variants'

describe('SectionSurface', () => {
  it('renders raised, tray, outlined, and plain variants with data-surface markers and 4px-grid padding', () => {
    const { container, rerender } = render(<SectionSurface>Raised body</SectionSurface>)
    const el = container.querySelector('[data-slot="section-surface"]')!
    expect(el).toHaveAttribute('data-surface', 'raised')
    expect(el).toHaveClass('bg-surface-raised', 'border-border', 'shadow-card-rest', 'p-4', 'md:p-6')

    rerender(<SectionSurface surface="tray" density="flush">Tray body</SectionSurface>)
    expect(el).toHaveAttribute('data-surface', 'tray')
    expect(el).toHaveClass('shadow-popover-elevated', 'p-0')

    rerender(<SectionSurface as="section" surface="outlined" density="compact" aria-label="Info">Outlined</SectionSurface>)
    expect(screen.getByRole('region', { name: 'Info' })).toHaveAttribute('data-surface', 'outlined')
    expect(screen.getByRole('region', { name: 'Info' })).toHaveClass('p-3', 'md:p-4', 'rounded-3xl')

    rerender(<SectionSurface surface="plain">Plain body</SectionSurface>)
    expect(container.querySelector('[data-slot="section-surface"]')).toHaveAttribute('data-surface', 'plain')
    expect(container.querySelector('[data-slot="section-surface"]')).toHaveClass('bg-transparent', 'p-0', 'shadow-none')
  })

  it('builds consistent class strings via sectionSurfaceClassName', () => {
    expect(sectionSurfaceClassName({ surface: 'tray', density: 'compact' })).toContain('shadow-popover-elevated')
    expect(sectionSurfaceClassName({ surface: 'plain', density: 'default' })).toContain('p-0')
  })
})
