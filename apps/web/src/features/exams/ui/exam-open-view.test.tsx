import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ExamOpenView, type ExamOpenViewProps } from './exam-open-view'

function props(overrides: Partial<ExamOpenViewProps> = {}): ExamOpenViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    attempts: [
      { attemptId: 'a1', title: 'TOPIK I kỳ 102', mode: 'mock', skill: null, answered: 23, total: 70, minutesLeft: 38 },
      { attemptId: 'a2', title: 'TOPIK II kỳ 91', mode: 'practice', skill: 'listening', answered: 12, total: 50, minutesLeft: null },
    ],
    onDiscard: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

describe('ExamOpenView (S26, SCR-C-EXAM-OPEN)', () => {
  it('lists every running attempt with its progress and time left (ST-C-EXAM-OPEN-LOADED, ACT-C-EXAM-OPEN-RESUME)', async () => {
    await renderWithRouter(<ExamOpenView {...props()} />)
    expect(await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 102' })).toHaveAttribute('href', '/exams/attempts/a1')
    expect(screen.getByText('Còn 38 phút')).toBeInTheDocument()
    expect(screen.getByText('Không giới hạn giờ')).toBeInTheDocument()
    expect(screen.getByText('Luyện tập phần Nghe, đã trả lời 12 trên 50')).toBeInTheDocument()
  })

  it('discards an attempt only after the confirmation (ACT-C-EXAM-OPEN-DISCARD, ST-C-EXAM-OPEN-DISCARD)', async () => {
    const onDiscard = vi.fn().mockResolvedValue(undefined)
    await renderWithRouter(<ExamOpenView {...props({ onDiscard })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Thao tác với TOPIK II kỳ 91' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Bỏ lượt này' }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Bỏ lượt đang làm?' })
    expect(onDiscard).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Bỏ lượt này' }))
    expect(onDiscard).toHaveBeenCalledWith('a2')
  })

  it('shows the empty state with the way back, and a failed read (ST-C-EXAM-OPEN-EMPTY, -ERROR, ACT-C-EXAM-OPEN-BACK)', async () => {
    const empty = await renderWithRouter(<ExamOpenView {...props({ attempts: [] })} />)
    expect(await screen.findByText('Không còn bài nào đang làm dở')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Về trang Luyện thi' })).toHaveAttribute('href', '/exams')
    expect(empty.container.querySelector('[data-slot="cover-illustration"][data-key="9"]')).not.toBeNull()
    assertScreenContracts(empty.container)
    empty.unmount()
    const error = await renderWithRouter(<ExamOpenView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Không tải được các bài đang làm dở')).toBeInTheDocument()
    assertScreenContracts(error.container)
  })

  it('frames open attempts under an Obsidian Sapphire stage in Bento cards without repeating the page title as a badge, and a framed loading skeleton', async () => {
    const { container, unmount } = await renderWithRouter(<ExamOpenView {...props()} />)
    await screen.findByRole('link', { name: 'Làm tiếp TOPIK I kỳ 102' })
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    expect(container.querySelector('[data-part="band"]')).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam')
    expect(container.querySelectorAll('[data-part="rows"] [data-slot="badge"]')).toHaveLength(0)
    expect(container.querySelector('[data-part="rows/row"]')).toHaveClass('bg-surface-raised', 'shadow-card-rest')
    assertScreenContracts(container)
    unmount()
    const loading = await renderWithRouter(<ExamOpenView {...props({ status: 'loading' })} />)
    expect(loading.container.querySelector('.bg-surface-raised [data-slot="skeleton"]')).not.toBeNull()
    assertScreenContracts(loading.container)
  })
})
