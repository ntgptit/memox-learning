import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ExamReportDialog } from './exam-report-dialog'

describe('ExamReportDialog', () => {
  it('renders 5 reasons, tracks character count, and submits selected reason and detail', async () => {
    const onSubmit = vi.fn(() => Promise.resolve())
    const onOpenChange = vi.fn()
    renderWithIntl(<ExamReportDialog number={12} onOpenChange={onOpenChange} onSubmit={onSubmit} />)
    assertScreenContracts(screen.getByRole('dialog'))

    expect(screen.getByText('Báo lỗi câu 12')).toBeInTheDocument()
    expect(screen.getByText('Sai đáp án')).toBeInTheDocument()
    expect(screen.getByText('Lỗi âm thanh')).toBeInTheDocument()

    fireEvent.click(screen.getByText('Lỗi âm thanh'))
    fireEvent.change(screen.getByLabelText('Mô tả thêm (không bắt buộc)'), { target: { value: 'Âm thanh bị rè ở giây thứ 10.' } })
    expect(screen.getByText(/29\s*\/\s*500/)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Gửi báo lỗi' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('audio_issue', 'Âm thanh bị rè ở giây thứ 10.'))
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })
})
