import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { ExamRunningDialog, type ExamRunningDialogProps } from './exam-running-dialog'

const props = (overrides: Partial<ExamRunningDialogProps> = {}): ExamRunningDialogProps => ({
  open: true,
  canRestart: true,
  pending: false,
  error: null,
  onCancel: vi.fn(),
  onResume: vi.fn(),
  onRestart: vi.fn(),
  ...overrides,
})

describe('ExamRunningDialog (ST-C-EXAM-START-RUNNING)', () => {
  it('says what is lost and offers to continue or to start again', async () => {
    const given = props()
    renderWithIntl(<ExamRunningDialog {...given} />)
    expect(screen.getByRole('alertdialog', { name: 'Bạn đang làm dở phần này' })).toHaveTextContent('các câu đã trả lời sẽ mất')
    await userEvent.click(screen.getByRole('button', { name: 'Làm lại từ đầu' }))
    expect(given.onRestart).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole('button', { name: 'Làm tiếp' }))
    expect(given.onResume).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(given.onCancel).toHaveBeenCalledOnce()
  })

  it('offers only to continue an attempt of an assignment', () => {
    renderWithIntl(<ExamRunningDialog {...props({ canRestart: false })} />)
    expect(screen.queryByRole('button', { name: 'Làm lại từ đầu' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Làm tiếp' })).toBeEnabled()
  })

  it('locks its buttons while it starts again, and shows a failure', () => {
    const { rerender } = renderWithIntl(<ExamRunningDialog {...props({ pending: true })} />)
    for (const button of screen.getAllByRole('button')) expect(button).toBeDisabled()
    rerender(<ExamRunningDialog {...props({ error: 'Không được' })} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Không được')
  })
})
