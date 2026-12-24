import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { HomeTopRow } from './home-top-row'

const draw = (today: { done: number; total: number; percent: number | null } | null = { done: 0, total: 3, percent: 0 }) =>
  renderWithRouter(<HomeTopRow greeting={{ kind: 'morning', name: 'Maya' }} today={today} />)

describe('HomeTopRow', () => {
  it('names the today chip with its day at every width, so a phone reader knows the count is today’s (UI-C-005)', async () => {
    await draw()
    const chip = await screen.findByRole('link', { name: 'Hôm nay 0 trên 3 thẻ' })
    expect(chip).toHaveAttribute('href', '/study/today')
  })

  it('hides the day word on a phone only visually, never with display none', async () => {
    await draw()
    const chip = await screen.findByRole('link', { name: 'Hôm nay 0 trên 3 thẻ' })
    const word = chip.querySelector('span')
    expect(word).toHaveTextContent('Hôm nay')
    expect(word).toHaveClass('sr-only')
    expect(word).not.toHaveClass('hidden')
  })

  it('emphasizes the learner name while keeping the greeting readable as one phrase', async () => {
    const { container } = await draw()
    const name = await screen.findByText('Maya')
    const greeting = container.querySelector('[data-part="band/toprow/greet"]')!
    expect(name).toHaveClass('text-foreground', 'type-heading')
    expect(greeting).toHaveTextContent('Chào buổi sáng, Maya')
  })

  it('gives the name a line of its own below 768 px, so the greeting beside the chip never cuts it (defect 2026-12-24-home-stage-cuts-name-and-wraps-arrows-at-360)', async () => {
    const { container } = await draw()
    const words = container.querySelector('[data-part="band/toprow/greet"]')!.lastElementChild!
    expect(words).toHaveClass('flex-col', 'md:block')
    expect(words.firstElementChild).toHaveTextContent('Chào buổi sáng,')
    expect(words.lastElementChild).toHaveTextContent('Maya')
    expect(words.lastElementChild).toHaveClass('truncate')
  })

  it('says only the count in the pill on a tablet at the large text size, so the name beside it stays whole', async () => {
    await draw({ done: 12, total: 40, percent: 30 })
    const pill = await screen.findByRole('link', { name: 'Hôm nay 12 trên 40 thẻ' })
    expect(within(pill).getByText('Hôm nay')).toHaveClass('md:not-sr-only', 'large-type:max-lg:sr-only')
  })

  it('shows the compact pill below 1280 and mounts HomeGoalCard on the right from 1280, hiding both while loading (M30 Q30.1)', async () => {
    const { unmount } = await draw({ done: 12, total: 40, percent: 30 })
    const pill = await screen.findByRole('link', { name: 'Hôm nay 12 trên 40 thẻ' })
    expect(pill).toHaveClass('xl:hidden')
    const goal = screen.getByRole('link', { name: /Mục tiêu hôm nay/ })
    expect(goal).toHaveAttribute('href', '/study/today')
    expect(goal.parentElement).toHaveClass('hidden', 'xl:block')
    expect(screen.getAllByRole('link')).toHaveLength(2)
    unmount()
    await draw(null)
    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })
})
