import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamFormat } from '../data/exam-catalogue'

import { ExamTargetDialog } from './exam-target-dialog'

const format: ExamFormat = { id: 'f2', code: 'topik-ii', name: 'TOPIK II', skills: ['listening', 'reading'], levelMin: 3, levelMax: 6, examCount: 4 }
const first: ExamFormat = { id: 'f1', code: 'topik-i', name: 'TOPIK I', skills: ['listening', 'reading'], levelMin: 1, levelMax: 2, examCount: 2 }
const goal = { id: 't1', formatId: 'f2', targetLevel: 5, targetScore: null, examDate: '2027-05-01', dailyMinutes: 15, updatedAt: '2026-12-16T00:00:00.000Z' }

describe('ExamTargetDialog (SCR-C-EXAM-TARGET, WBS-EXM-P2-06)', () => {
  it('saves target level, exam date, daily minutes, and optional score', async () => {
    const onSave = vi.fn().mockResolvedValue(null)
    const onOpenChange = vi.fn()

    renderWithIntl(<ExamTargetDialog open onOpenChange={onOpenChange} format={format} formats={[format]} targets={[]} onSave={onSave} />)
    assertScreenContracts(screen.getByRole('dialog'))

    fireEvent.click(screen.getByRole('button', { name: 'Cấp 4' }))
    fireEvent.change(screen.getByLabelText('Ngày thi dự kiến'), { target: { value: '2027-04-12' } })
    fireEvent.click(screen.getByRole('button', { name: '30 phút' }))
    fireEvent.change(screen.getByLabelText('Điểm mục tiêu (tuỳ chọn)'), { target: { value: '160' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lưu mục tiêu' }))

    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith({
        formatId: 'f2',
        targetLevel: 4,
        examDate: '2027-04-12',
        dailyMinutes: 30,
        targetScore: 160,
      }),
    )
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('asks confirmation before clearing an existing goal', async () => {
    const onClear = vi.fn().mockResolvedValue(undefined)

    renderWithIntl(
      <ExamTargetDialog
        open
        onOpenChange={vi.fn()}
        format={format}
        formats={[format]}
        targets={[goal]}
        onSave={vi.fn()}
        onClear={onClear}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Xoá mục tiêu' }))
    expect(await screen.findByText('Xoá mục tiêu kỳ thi này?')).toBeInTheDocument()
    const clearButtons = screen.getAllByRole('button', { name: 'Xoá mục tiêu' })
    fireEvent.click(clearButtons[clearButtons.length - 1]!)
    await waitFor(() => expect(onClear).toHaveBeenCalledWith('t1'))
  })

  it('has no exam choice when only one exam format is on the device', () => {
    renderWithIntl(<ExamTargetDialog open onOpenChange={vi.fn()} format={format} formats={[format]} targets={[]} onSave={vi.fn()} />)
    expect(screen.queryByRole('combobox', { name: 'Kỳ thi' })).not.toBeInTheDocument()
  })

  it('switches the exam, its levels and its saved goal, and saves the goal for the chosen exam', async () => {
    const onSave = vi.fn().mockResolvedValue(null)
    renderWithIntl(<ExamTargetDialog open onOpenChange={vi.fn()} format={format} formats={[first, format]} targets={[goal]} onSave={onSave} />)

    expect(screen.getByLabelText('Ngày thi dự kiến')).toHaveValue('2027-05-01')
    await userEvent.click(screen.getByRole('combobox', { name: 'Kỳ thi' }))
    await userEvent.click(await screen.findByRole('option', { name: 'TOPIK I' }))

    expect(screen.getByLabelText('Ngày thi dự kiến')).toHaveValue('')
    expect(screen.queryByRole('button', { name: 'Cấp 5' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cấp 1' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lưu mục tiêu' }))

    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ formatId: 'f1', targetLevel: 1 })))
  })

  it('locks the exam choice and the save button until the save finishes, then closes once', async () => {
    let finish: (value: null) => void = () => undefined
    const onSave = vi.fn(() => new Promise<null>((resolve) => (finish = resolve)))
    const onOpenChange = vi.fn()
    renderWithIntl(<ExamTargetDialog open onOpenChange={onOpenChange} format={format} formats={[first, format]} targets={[goal]} onSave={onSave} />)

    fireEvent.click(screen.getByRole('button', { name: 'Lưu mục tiêu' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu mục tiêu' })).toBeDisabled())
    expect(screen.getByRole('combobox', { name: 'Kỳ thi' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Lưu mục tiêu' }))
    expect(onSave).toHaveBeenCalledTimes(1)

    finish(null)
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
    expect(onOpenChange).toHaveBeenCalledTimes(1)
  })

  it('lists only the levels of the known scale and keeps a saved level outside it', async () => {
    renderWithIntl(<ExamTargetDialog open onOpenChange={vi.fn()} format={format} formats={[format]} targets={[goal]} scaleLevels={{ f2: [3, 4, 6] }} onSave={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Cấp 3' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cấp 5' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cấp 6' })).toBeInTheDocument()
    expect(screen.queryByText(/Chưa xác định được thang điểm/)).not.toBeInTheDocument()
  })

  it('hides levels the scale does not have', () => {
    renderWithIntl(<ExamTargetDialog open onOpenChange={vi.fn()} format={format} formats={[format]} targets={[]} scaleLevels={{ f2: [3, 6] }} onSave={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Cấp 4' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cấp 5' })).not.toBeInTheDocument()
  })

  it('lets a goal be saved before the scale is known and says the data is not enough yet', async () => {
    const onSave = vi.fn().mockResolvedValue(null)
    renderWithIntl(<ExamTargetDialog open onOpenChange={vi.fn()} format={format} formats={[format]} targets={[]} scaleLevels={{}} onSave={onSave} />)
    expect(screen.getByText(/Chưa xác định được thang điểm của kỳ thi này/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cấp 4' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cấp 4' }))
    fireEvent.click(screen.getByRole('button', { name: 'Lưu mục tiêu' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ formatId: 'f2', targetLevel: 4 })))
  })

  it('asks to pick the level again when a sync drops the chosen level, keeping what was typed', async () => {
    const onSave = vi.fn().mockResolvedValue(null)
    const props = { open: true, onOpenChange: vi.fn(), format, formats: [format], targets: [], onSave }
    const { rerender } = renderWithIntl(<ExamTargetDialog {...props} scaleLevels={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Cấp 4' }))
    fireEvent.change(screen.getByLabelText('Ngày thi dự kiến'), { target: { value: '2027-04-12' } })
    fireEvent.change(screen.getByLabelText('Điểm mục tiêu (tuỳ chọn)'), { target: { value: '160' } })

    rerender(<ExamTargetDialog {...props} scaleLevels={{ f2: [3, 5, 6] }} />)

    expect(screen.queryByRole('button', { name: 'Cấp 4' })).not.toBeInTheDocument()
    expect(screen.getByText('Cấp đã chọn không còn trong thang điểm của kỳ thi này. Hãy chọn lại cấp mục tiêu.')).toBeInTheDocument()
    const save = screen.getByRole('button', { name: 'Lưu mục tiêu' })
    expect(save).toBeDisabled()
    fireEvent.click(save)
    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Ngày thi dự kiến')).toHaveValue('2027-04-12')
    expect(screen.getByLabelText('Điểm mục tiêu (tuỳ chọn)')).toHaveValue(160)

    fireEvent.click(screen.getByRole('button', { name: 'Cấp 5' }))
    expect(screen.queryByText(/Hãy chọn lại cấp mục tiêu/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Lưu mục tiêu' }))
    await waitFor(() => expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ targetLevel: 5, examDate: '2027-04-12', targetScore: 160 })))
  })
})
