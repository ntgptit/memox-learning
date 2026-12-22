import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { daysToMs } from '@/features/srs'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { SrsIntervalsDialog } from './srs-intervals-dialog'

const INTERVALS = { 1: daysToMs(1), 2: daysToMs(3), 3: daysToMs(7), 4: daysToMs(14), 5: daysToMs(30), 6: daysToMs(60), 7: daysToMs(120) }

describe('SrsIntervalsDialog (SCR-C-SRS-INTERVALS)', () => {
  it('refuses a box that is not longer than the box before, and saves nothing', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn(async () => {})
    renderWithIntl(<SrsIntervalsDialog open onOpenChange={vi.fn()} intervals={INTERVALS} onSave={onSave} />)
    const dialog = await screen.findByRole('dialog', { name: 'Khoảng ôn' })
    assertScreenContracts(dialog)
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Hộp 1' })).toHaveFocus())
    const box3 = screen.getByRole('textbox', { name: 'Hộp 3' })
    await user.clear(box3)
    await user.type(box3, '2')
    await user.click(screen.getByRole('button', { name: 'Xong' }))
    expect(onSave).not.toHaveBeenCalled()
    expect(box3).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Phải dài hơn khoảng của hộp trước.')).toBeInTheDocument()
  })

  it('saves the days as a schedule and closes', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn(async () => {})
    const onOpenChange = vi.fn()
    renderWithIntl(<SrsIntervalsDialog open onOpenChange={onOpenChange} intervals={INTERVALS} onSave={onSave} />)
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Hộp 1' })).toHaveFocus())
    const box7 = screen.getByRole('textbox', { name: 'Hộp 7' })
    await user.clear(box7)
    await user.type(box7, '200')
    await user.click(screen.getByRole('button', { name: 'Xong' }))
    expect(onSave).toHaveBeenCalledWith({ ...INTERVALS, 7: daysToMs(200) })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
