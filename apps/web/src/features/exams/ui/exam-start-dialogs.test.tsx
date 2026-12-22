import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ExamDownloadDialog, ExamStartDialog } from './exam-start-dialogs'

describe('ExamStartDialog and ExamDownloadDialog (SCR-C-EXAM-START, SCR-C-EXAM-DOWNLOAD)', () => {
  it('picks an exam start mode and starts (SCR-C-EXAM-START)', async () => {
    const user = userEvent.setup()
    const onStart = vi.fn()
    const choices = [
      { mode: 'mock' as const, skill: null, questions: 70, seconds: 6000, points: 200 },
      { mode: 'practice' as const, skill: 'listening' as const, questions: 30, seconds: 3600, points: 100 },
    ]
    renderWithIntl(<ExamStartDialog open onOpenChange={vi.fn()} choices={choices} initial={choices[0]!} onStart={onStart} pending={false} error={null} />)
    const dialog = await screen.findByRole('dialog', { name: 'Làm bài' })
    assertScreenContracts(dialog)
    await user.click(within(dialog).getByRole('button', { name: 'Bắt đầu' }))
    expect(onStart).toHaveBeenCalledWith(choices[0])
  })

  it('offers keep-offline vs passing download options (SCR-C-EXAM-DOWNLOAD)', async () => {
    const user = userEvent.setup()
    const onFetch = vi.fn()
    renderWithIntl(<ExamDownloadDialog open onOpenChange={vi.fn()} onFetch={onFetch} online />)
    const dialog = await screen.findByRole('dialog', { name: 'Tải đề về máy?' })
    assertScreenContracts(dialog)
    await user.click(within(dialog).getByRole('button', { name: 'Tải về máy' }))
    expect(onFetch).toHaveBeenCalledWith(true)
  })
})
