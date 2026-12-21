import { fireEvent, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { SessionComplete } from './session-complete'

const face = (text: string, lang: string) => ({ text, lang, dir: 'ltr' as const, languageLabel: lang })
const forgotten = (id: string, word: string, meaning: string) => ({ id, front: face(word, 'ko'), back: face(meaning, 'vi') })

describe('SessionComplete (S13)', () => {
  it('says what was done, the streak and the time, draws the box ladder with its caption, lists the cards to look at and offers one filled button (ST-C-REVIEW-COMPLETE-DEFAULT)', async () => {
    const onNewRound = vi.fn()
    await renderWithRouter(
      <SessionComplete
        title="Xong vòng ôn, 3 thẻ"
        body="1 thẻ lên hộp cao hơn · 1 thẻ đã thuộc · 1 thẻ về hộp 1 để được hỏi lại sớm"
        mood={{ streakDays: 5, minutes: 4 }}
        moves={[
          { id: 'c1', from: 3, to: 1 },
          { id: 'c2', from: 2, to: 3 },
          { id: 'c3', from: 7, to: 100 },
        ]}
        attention={[forgotten('c1', '잡채', 'miến trộn')]}
        primary={{ label: 'Bắt đầu vòng mới', onClick: onNewRound }}
        secondary={{ label: 'Xong', link: { label: 'Xong', to: '/decks' } }}
      />,
    )
    const heading = await screen.findByRole('heading', { name: 'Xong vòng ôn, 3 thẻ' })
    expect(heading).toBeInTheDocument()
    expect(heading.closest('section')).toHaveClass('bg-surface-raised', 'shadow-popover-elevated')
    expect(screen.getByText('Chuỗi 5 ngày liên tiếp · 4 phút')).toBeInTheDocument()
    expect(screen.getByRole('figure')).toHaveTextContent('1 thẻ lên hộp cao hơn · 1 thẻ đã thuộc · 1 thẻ về hộp 1 để được hỏi lại sớm')
    const attention = screen.getByRole('region', { name: 'Cần chú ý' })
    expect(attention).toHaveClass('bg-surface-raised', 'shadow-card-rest')
    expect(within(attention).getByRole('list')).toHaveClass('divide-y', 'divide-border')
    expect(within(attention).getByRole('list')).not.toHaveClass('border-y')
    expect(within(attention).getByText('1 thẻ')).toBeInTheDocument()
    expect(within(attention).getByText('잡채')).toHaveAttribute('lang', 'ko')
    expect(within(attention).getByText('miến trộn')).toBeInTheDocument()
    expect(within(attention).getByText('Hộp 3 → Hộp 1')).toHaveClass('text-destructive')
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Xong' })).toHaveAttribute('href', '/decks')
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu vòng mới' }))
    expect(onNewRound).toHaveBeenCalledTimes(1)
  })

  it('keeps the list short, shows the minutes alone without a streak and the body under the title without a ladder', async () => {
    await renderWithRouter(
      <SessionComplete
        title="Đã phát hết 12 thẻ"
        body="Không có thẻ nào bị quên."
        mood={{ streakDays: 0, minutes: 2 }}
        attention={['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ ...forgotten(id, `từ ${id}`, `nghĩa ${id}`), mark: 'Sai 2 lần' }))}
        primary={{ label: 'Phát lại', onClick: vi.fn() }}
      />,
    )
    expect(await screen.findByText('2 phút')).toBeInTheDocument()
    expect(screen.queryByText(/liên tiếp/)).not.toBeInTheDocument()
    expect(screen.queryByRole('figure')).not.toBeInTheDocument()
    expect(screen.getByText('Không có thẻ nào bị quên.')).toBeInTheDocument()
    const attention = screen.getByRole('region', { name: 'Cần chú ý' })
    expect(within(attention).getAllByRole('listitem')).toHaveLength(5)
    expect(within(attention).getAllByText('Sai 2 lần')).toHaveLength(5)
    expect(within(attention).getByText('Và 2 thẻ khác')).toBeInTheDocument()
  })
})
