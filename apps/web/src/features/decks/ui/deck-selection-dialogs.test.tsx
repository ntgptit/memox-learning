import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { DeckSelectionDialogs, type DeckSelectionDialogsProps } from './deck-selection-dialogs'

function props(overrides: Partial<DeckSelectionDialogsProps> = {}): DeckSelectionDialogsProps {
  return { confirm: null, count: 2, deleteImpact: null, busy: false, onClose: vi.fn(), onConfirmRelearn: vi.fn(), onConfirmDelete: vi.fn(), ...overrides }
}

describe('DeckSelectionDialogs', () => {
  it('asks before deleting the selected decks, naming the sub-decks and cards that go (ST-C-DECK-LIST-SELECT-DELETE)', async () => {
    const onConfirmDelete = vi.fn()
    renderWithIntl(<DeckSelectionDialogs {...props({ confirm: 'delete', deleteImpact: { deckCount: 3, cardCount: 40 }, onConfirmDelete })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Xoá 2 bộ thẻ?' })
    expect(dialog).toHaveTextContent('3 bộ thẻ (gồm cả bộ con) và 40 thẻ sẽ bị xoá cùng tiến độ học. Không hoàn tác được.')
    await userEvent.click(screen.getByRole('button', { name: 'Xoá' }))
    expect(onConfirmDelete).toHaveBeenCalled()
  })

  it('asks before learning the selected decks again, and cancels without a change (ST-C-DECK-LIST-SELECT-RELEARN)', async () => {
    const onClose = vi.fn()
    const onConfirmRelearn = vi.fn()
    renderWithIntl(<DeckSelectionDialogs {...props({ confirm: 'relearn', onClose, onConfirmRelearn })} />)
    expect(await screen.findByRole('alertdialog', { name: 'Học lại 2 bộ thẻ?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(onClose).toHaveBeenCalled()
    expect(onConfirmRelearn).not.toHaveBeenCalled()
  })
})
