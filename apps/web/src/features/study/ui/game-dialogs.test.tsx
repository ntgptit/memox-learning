import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { CardEditDialog, FillRightDialog } from './game-dialogs'

const face = (text: string, lang: string) => ({ text, lang, dir: 'ltr' as const, languageLabel: lang.toUpperCase() })
const CARD = { cardId: 'c1', front: face('비빔밥', 'ko'), back: face('cơm trộn', 'vi') }

describe('the dialogs of the games', () => {
  it('"Tôi đúng" passes "Không hiện lại" to both answers (ST-C-LEARN-FILL-RIGHT-HINT, BR-TYPE-015)', () => {
    const onAccept = vi.fn()
    renderWithIntl(<FillRightDialog open onAccept={onAccept} onCancel={vi.fn()} />)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Không hiện lại' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tính là đúng' }))
    expect(onAccept).toHaveBeenCalledWith(true)
  })

  it('edits the two texts and asks before dropping a change (SCR-C-STUDY-CARD-EDIT, BR-WORD-02)', async () => {
    const onClose = vi.fn()
    const onSave = vi.fn(() => Promise.resolve(true))
    renderWithIntl(<CardEditDialog card={CARD} onClose={onClose} onSave={onSave} />)
    const dialog = screen.getByRole('dialog', { name: 'Sửa thẻ' })
    assertScreenContracts(dialog)
    expect(within(dialog).getByRole('button', { name: 'Lưu' })).toBeDisabled()
    expect(within(dialog).getByLabelText('Tiếng Việt')).toHaveValue('cơm trộn')
    fireEvent.change(within(dialog).getByLabelText('Tiếng Hàn'), { target: { value: '비빔밥 ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Huỷ' }))
    expect(await screen.findByRole('alertdialog', { name: 'Bỏ thay đổi?' })).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ thay đổi' }))
    expect(onClose).toHaveBeenCalled()
  })
})
