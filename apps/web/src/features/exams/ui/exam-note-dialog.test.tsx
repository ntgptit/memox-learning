import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ExamNoteDialog } from './exam-note-dialog'

describe('ExamNoteDialog (SCR-C-EXAM-NOTE)', () => {
  it('edits and saves a question note', async () => {
    const onSave = vi.fn(() => Promise.resolve())
    const onOpenChange = vi.fn()
    renderWithIntl(<ExamNoteDialog number={5} initial="Ghi chú cũ" onOpenChange={onOpenChange} onSave={onSave} />)
    const dialog = await screen.findByRole('dialog')
    assertScreenContracts(dialog)
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Nhớ ngữ pháp -(으)ㄹ 텐데' } })
    fireEvent.click(screen.getByRole('button', { name: /Lưu/ }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith('Nhớ ngữ pháp -(으)ㄹ 텐데'))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})
