import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { SessionResumeDialog, type SessionResumeDialogProps } from './session-resume-dialog'

function props(overrides: Partial<SessionResumeDialogProps> = {}): SessionResumeDialogProps {
  return {
    open: true,
    onOpenChange: vi.fn(),
    deckId: 'd1',
    summary: { deckName: 'Món ăn Hàn Quốc', stepLabel: 'Đoán', learningPercent: 40 },
    pending: false,
    onRestart: vi.fn(),
    ...overrides,
  }
}

describe('SessionResumeDialog (SCR-C-SESSION-RESUME)', () => {
  it('shows the saved session\'s progress and resumes it on the learn screen (ST-C-SESSION-RESUME-OPEN, ACT-C-SESSION-RESUME-RESUME)', async () => {
    await renderWithRouter(<SessionResumeDialog {...props()} />)
    const dialog = await screen.findByRole('dialog', { name: 'Tiếp tục phiên học?' })
    assertScreenContracts(dialog)
    expect(dialog).toHaveTextContent('Bạn đang học dở Món ăn Hàn Quốc ở bước Đoán, đã xong 40%.')
    expect(screen.getByRole('link', { name: 'Tiếp tục' })).toHaveAttribute('href', '/decks/d1/learn?session=continue')
  })

  it('starts over by dropping the snapshot, and closes without a change (ACT-C-SESSION-RESUME-RESTART, -CANCEL)', async () => {
    const onRestart = vi.fn()
    const onOpenChange = vi.fn()
    await renderWithRouter(<SessionResumeDialog {...props({ onRestart, onOpenChange })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Bắt đầu lại' }))
    expect(onRestart).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
  })
})
