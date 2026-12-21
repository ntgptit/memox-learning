import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { NoPairView } from './no-pair-view'

describe('NoPairView (/decks/learn and /decks/review without a pair)', () => {
  it('says nothing is chosen to learn and leads to Today (ST-C-LEARN-NO-PAIR-EMPTY)', async () => {
    await renderWithRouter(<NoPairView kind="learn" onExit={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Học mới' })).toBeInTheDocument()
    expect(screen.getByText('Chưa chọn bộ thẻ để học')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mở Học hôm nay' })).toHaveAttribute('href', '/study/today')
    expect(document.querySelector('svg')).not.toBeNull()
  })

  it('says nothing is chosen to review, and × leaves (ST-C-REVIEW-NO-PAIR-EMPTY)', async () => {
    const onExit = vi.fn()
    await renderWithRouter(<NoPairView kind="review" onExit={onExit} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Ôn tập' })).toBeInTheDocument()
    expect(screen.getByText('Chưa chọn bộ thẻ để ôn')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Thoát phiên học' }))
    expect(onExit).toHaveBeenCalled()
  })
})
