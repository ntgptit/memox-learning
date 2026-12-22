import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { Deck } from '@/features/catalogue'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { CardTransferDialog, type CardTransferDialogProps } from './card-transfer-dialog'

const target = { id: 'd2', name: 'Món ăn đường phố', firstName: 'Món ăn đường phố', secondName: '', parentId: null, firstLanguageId: 1, secondLanguageId: 2 } as unknown as Deck

function props(overrides: Partial<CardTransferDialogProps> = {}): CardTransferDialogProps {
  return { kind: 'move', count: 3, targets: [target], pending: false, onOpenChange: vi.fn(), onConfirm: vi.fn(), ...overrides }
}

describe('CardTransferDialog (SCR-C-CARD-TRANSFER)', () => {
  it('moves the selected cards to the chosen deck, confirm off until one is chosen (ACT-C-CARD-TRANSFER-TARGET, -CONFIRM)', async () => {
    const onConfirm = vi.fn()
    renderWithIntl(<CardTransferDialog {...props({ onConfirm })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Chuyển 3 thẻ sang bộ thẻ khác' })
    expect(dialog).toBeInTheDocument()
    assertScreenContracts(dialog)
    const confirm = screen.getByRole('button', { name: 'Chuyển' })
    expect(confirm).toBeDisabled()
    expect(screen.getByRole('combobox', { name: 'Bộ thẻ nhận các thẻ đã chọn' })).toHaveTextContent('Chọn bộ thẻ')
    await userEvent.click(screen.getByRole('combobox', { name: 'Bộ thẻ nhận các thẻ đã chọn' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Món ăn đường phố' }))
    await userEvent.click(confirm)
    expect(onConfirm).toHaveBeenCalledWith('d2')
  })

  it('copies under the copy title, and says there is no other deck when none fits (ST-C-CARD-TRANSFER-NO-TARGET)', async () => {
    renderWithIntl(<CardTransferDialog {...props({ kind: 'copy', targets: [] })} />)
    expect(await screen.findByRole('dialog', { name: 'Sao chép 3 thẻ sang bộ thẻ khác' })).toBeInTheDocument()
    expect(screen.getByText('Chưa có bộ thẻ nào khác cùng cặp ngôn ngữ để chuyển tới.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sao chép' })).toBeDisabled()
  })

  it('cancels without a change (ACT-C-CARD-TRANSFER-CANCEL)', async () => {
    const onOpenChange = vi.fn()
    const onConfirm = vi.fn()
    renderWithIntl(<CardTransferDialog {...props({ onOpenChange, onConfirm })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Huỷ' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
