import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { DeckMenuDialogs } from './deck-menu-dialogs'
import { DeckSelectionDialogs, type DeckSelectionDialogsProps } from './deck-selection-dialogs'

function props(overrides: Partial<DeckSelectionDialogsProps> = {}): DeckSelectionDialogsProps {
  return { confirm: null, count: 2, deleteImpact: null, busy: false, onClose: vi.fn(), onConfirmRelearn: vi.fn(), onConfirmDelete: vi.fn(), ...overrides }
}

describe('DeckSelectionDialogs', () => {
  it('asks before deleting the selected decks, naming the sub-decks and cards that go (ST-C-DECK-LIST-SELECT-DELETE)', async () => {
    const onConfirmDelete = vi.fn()
    renderWithIntl(<DeckSelectionDialogs {...props({ confirm: 'delete', deleteImpact: { deckCount: 3, cardCount: 40 }, onConfirmDelete })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Xoá 2 bộ thẻ?' })
    assertScreenContracts(dialog)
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

  it('renders copy, export, and relearn deck menu overlays with clean screen contracts (SCR-C-DECK-COPY, SCR-C-DECK-EXPORT, SCR-C-DECK-RELEARN)', async () => {
    const base = { pending: false, deckName: 'Món ăn Hàn Quốc', copyTargets: [], onClose: vi.fn(), onConfirmDelete: vi.fn(), onConfirmReset: vi.fn(), onConfirmRelearn: vi.fn(), onConfirmCopy: vi.fn(), onConfirmExport: vi.fn() }
    const copy = renderWithIntl(<DeckMenuDialogs {...base} dialog={{ kind: 'copy' }} />)
    assertScreenContracts(await screen.findByRole('dialog'))
    copy.unmount()

    const exp = renderWithIntl(<DeckMenuDialogs {...base} dialog={{ kind: 'export' }} />)
    assertScreenContracts(await screen.findByRole('dialog'))
    exp.unmount()

    const rel = renderWithIntl(<DeckMenuDialogs {...base} dialog={{ kind: 'relearn', count: 5 }} />)
    assertScreenContracts(await screen.findByRole('alertdialog'))
    rel.unmount()
  })
})
