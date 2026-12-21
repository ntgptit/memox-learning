import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AppLink } from '@/shared/ui'

import { renderWithRouter } from './router'

describe('renderWithRouter', () => {
  it('draws a view whose AppLink builds its href from the route it names, with the app’s Intl', async () => {
    await renderWithRouter(
      <AppLink to="/decks/$deckId" params={{ deckId: 'a b' }}>
        Mở
      </AppLink>,
    )
    expect(await screen.findByRole('link', { name: 'Mở' })).toHaveAttribute('href', '/decks/a%20b')
  })
})
