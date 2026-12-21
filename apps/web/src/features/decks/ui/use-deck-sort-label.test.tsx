import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { DECK_SORT_CHOICES, type DeckSort } from '@/features/preferences'

import { renderWithIntl } from '../../../../tests/render'

import { sortKey, useDeckSortLabel } from './use-deck-sort-label'

function Labels({ choices }: { choices: readonly DeckSort[] }) {
  const label = useDeckSortLabel()
  return (
    <ul>
      {choices.map((choice) => (
        <li key={sortKey(choice)}>{label(choice)}</li>
      ))}
    </ul>
  )
}

describe('useDeckSortLabel', () => {
  it('names every order choice of the list, and an unknown one as name A → Z', () => {
    renderWithIntl(<Labels choices={[...DECK_SORT_CHOICES, { key: 'study', direction: 'desc' } as DeckSort]} />)
    const names = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(names).toHaveLength(DECK_SORT_CHOICES.length + 1)
    expect(names.every((name) => name !== '' && !name?.startsWith('deck.list.sort'))).toBe(true)
    expect(names.at(-1)).toBe(names[0])
    expect(sortKey({ key: 'updated', direction: 'desc' })).toBe('updated:desc')
  })
})
