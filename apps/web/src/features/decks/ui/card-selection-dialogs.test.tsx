import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { CardSelectionDialogs, type CardSelectionDialogsProps } from './card-selection-dialogs'

function props(overrides: Partial<CardSelectionDialogsProps> = {}): CardSelectionDialogsProps {
  return { confirm: null, transfer: null, count: 2, targets: [], busy: false, onClose: vi.fn(), onConfirmRelearn: vi.fn(), onConfirmDelete: vi.fn(), onConfirmTransfer: vi.fn(), ...overrides }
}

describe('CardSelectionDialogs', () => {
  it('asks before deleting the selected cards (ST-C-DECK-DETAIL-BULK-DELETE)', async () => {
    const onConfirmDelete = vi.fn()
    renderWithIntl(<CardSelectionDialogs {...props({ confirm: 'delete', onConfirmDelete })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Xoá các thẻ đã chọn?' })
    expect(dialog).toHaveTextContent('2 thẻ sẽ bị xoá cùng tiến độ học của chúng. Không hoàn tác được.')
    await userEvent.click(screen.getByRole('button', { name: 'Xoá' }))
    expect(onConfirmDelete).toHaveBeenCalled()
  })

  it('asks before learning the selected cards again (ST-C-DECK-DETAIL-BULK-RELEARN)', async () => {
    const onClose = vi.fn()
    renderWithIntl(<CardSelectionDialogs {...props({ confirm: 'relearn', onClose })} />)
    expect(await screen.findByRole('alertdialog', { name: 'Học lại 2 thẻ?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(onClose).toHaveBeenCalled()
  })
})
