import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { VocabularyDialog, type VocabularyDialogProps } from './authoring-vocabulary-dialog'

const decks = [
  { id: 'd1', name: 'TOPIK I: 800 từ', cardCount: 800 },
  { id: 'd2', name: 'Từ vựng Nghe', cardCount: 120 },
]

function props(change: Partial<VocabularyDialogProps> = {}): VocabularyDialogProps {
  return { open: true, decks: { status: 'ready', value: decks }, current: null, busy: false, onClose: vi.fn(), onSave: vi.fn(), ...change }
}

describe('VocabularyDialog (SCR-A-EXAM-VOCABULARY)', () => {
  it('links the chosen published deck (ST-A-EXAM-VOCABULARY-OPEN, ACT-A-EXAM-VOCABULARY-SAVE)', async () => {
    const onSave = vi.fn()
    renderWithIntl(<VocabularyDialog {...props({ onSave })} />)
    const dialog = await screen.findByRole('dialog', { name: 'Bộ từ vựng của đề' })
    assertScreenContracts(document.body)
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Bộ thẻ mẫu' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Từ vựng Nghe (120 thẻ)' }))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(onSave).toHaveBeenCalledWith('d2')
  })

  it('unlinks with Không có, and says when no deck is published (ST-A-EXAM-VOCABULARY-NONE)', async () => {
    const onSave = vi.fn()
    renderWithIntl(<VocabularyDialog {...props({ decks: { status: 'ready', value: [] }, current: null, onSave })} />)
    expect(await screen.findByText('Chưa có bộ thẻ mẫu nào được xuất bản để gắn vào đề.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(onSave).toHaveBeenCalledWith(null)
  })

  it('says when the decks cannot be read, and cannot save then (ST-A-EXAM-VOCABULARY-LOAD-FAILED)', async () => {
    renderWithIntl(<VocabularyDialog {...props({ decks: { status: 'error' } })} />)
    expect(await screen.findByText('Không tải được danh sách.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  })

  it('waits while saving: no second save, Huỷ off (ST-A-EXAM-VOCABULARY-SUBMITTING, ACT-A-EXAM-VOCABULARY-CANCEL)', async () => {
    const onClose = vi.fn()
    const { rerender } = renderWithIntl(<VocabularyDialog {...props({ current: 'd1', onClose })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Huỷ' }))
    expect(onClose).toHaveBeenCalled()
    rerender(<VocabularyDialog {...props({ current: 'd1', busy: true })} />)
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Huỷ' })).toBeDisabled()
  })
})
