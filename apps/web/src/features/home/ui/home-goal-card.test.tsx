import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { HomeGoalCard } from './home-goal-card'

const draw = (done: number, total: number, percent: number | null) => renderWithRouter(<HomeGoalCard today={{ done, total, percent }} />)

describe('HomeGoalCard', () => {
  it('reads as one link to today, with the goal, the ratio and what is left (ST-C-HOME-PROGRESS-NOT-STARTED, -IN-PROGRESS)', async () => {
    await draw(12, 40, 30)
    const card = await screen.findByRole('link', { name: /Mục tiêu hôm nay/ })
    expect(card).toHaveAttribute('href', '/study/today')
    expect(card).toHaveTextContent('Mục tiêu hôm nay12 trên 40 thẻCòn 28 thẻ đến hạn')
    expect(card.querySelector('[data-slot="progress-ring-value"]')).not.toBeNull()
  })

  it.each([
    ['no card due today', 0, 0, null, 'Hôm nay không có thẻ đến hạn'],
    ['every due card reviewed', 9, 9, 100, 'Đã ôn xong thẻ đến hạn'],
    ['nothing reviewed yet', 0, 5, 0, 'Còn 5 thẻ đến hạn'],
  ])('says so plainly when %s (ST-C-HOME-PROGRESS-IDLE, -COMPLETED)', async (_case, done, total, percent, note) => {
    await draw(done, total, percent)
    expect(await screen.findByText(note)).toBeInTheDocument()
  })

  it('is the one tilted glass card of the hero, drawn compactly on paper tokens over the dark stage (DESIGN glass rule)', async () => {
    await draw(1, 2, 50)
    expect(await screen.findByRole('link')).toHaveClass('rotate-3', 'shadow-glass', 'backdrop-blur-md', 'scheme-paper', 'px-4', 'py-3')
  })
})
