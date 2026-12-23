import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { DeckAreaTabs } from './deck-area-tabs'

describe('DeckAreaTabs (owner 2026-12-23: the switch was taller than the tabs of the rest of the app)', () => {
  it('is 44 px high as a whole, like TabsList, and each link fills it', async () => {
    await renderWithRouter(<DeckAreaTabs current="mine" />)
    const nav = await screen.findByRole('navigation', { name: 'Khu bộ thẻ' })
    expect(nav).toHaveClass('h-11')
    for (const link of within(nav).getAllByRole('link')) {
      expect(link).toHaveClass('h-full')
      expect(link).not.toHaveClass('h-11')
    }
  })

  it('keeps a 44 px touch area on each link though the pill is 36 px', async () => {
    await renderWithRouter(<DeckAreaTabs current="mine" />)
    for (const link of within(await screen.findByRole('navigation', { name: 'Khu bộ thẻ' })).getAllByRole('link')) {
      expect(link).toHaveClass('relative', 'before:absolute', 'before:-inset-y-1', 'before:inset-x-0')
    }
  })

  it('marks the current area', async () => {
    await renderWithRouter(<DeckAreaTabs current="curated" />)
    expect(await screen.findByRole('link', { name: 'Bộ thẻ mẫu' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Của tôi' })).not.toHaveAttribute('aria-current')
  })
})
