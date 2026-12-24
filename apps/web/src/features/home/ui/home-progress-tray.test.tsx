import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { HomeProgressTray } from './home-progress-tray'
import type { HomeProgress } from './home-view-types'

const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']
const weekOf = (studied: number, today: number) => days.map((day, index) => ({ day, studied: index < studied, today: index === today }))

const weekDays = [
  { day: '2026-12-07', learnedCards: 4 },
  { day: '2026-12-08', learnedCards: 0 },
  { day: '2026-12-09', learnedCards: 12 },
  { day: '2026-12-10', learnedCards: 6 },
  { day: '2026-12-11', learnedCards: 8 },
  { day: '2026-12-12', learnedCards: 0 },
  { day: '2026-12-13', learnedCards: 6 },
]

const progress: HomeProgress = {
  learned: { count: 1250, learningCount: 18, percent: 42 },
  streak: { current: 15, longest: 21, week: weekOf(5, 4) },
  weekLearned: 36,
  weekDays,
}

const draw = (over: Partial<HomeProgress> = {}) => renderWithRouter(<HomeProgressTray progress={{ ...progress, ...over }} />)

describe('HomeProgressTray', () => {
  it('is a list named Tiến độ of three links: learnt cards to /stats, the streak to /stats/streak, the 7-day gain to /stats (ST-C-HOME-ACTIVITY)', async () => {
    await draw()
    const tray = await screen.findByRole('list', { name: 'Tiến độ' })
    expect(tray).toHaveClass('border', 'border-border', 'bg-surface-raised', 'shadow-popover-elevated', 'lg:grid-cols-12')
    const links = within(tray).getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/stats', '/stats/streak', '/stats'])
    expect(links[0]).toHaveTextContent(/1\.250 thẻ/)
    expect(links[0]).toHaveTextContent(/đã thuộc, 42\s?%/)
    expect(links[0]).toHaveTextContent(/18 đang học/)
    expect(links[0]!.querySelector('[aria-hidden="true"].md\\:hidden')).toHaveTextContent('đã thuộc')
    expect(links[2]).toHaveTextContent(/\+36 thẻ/)
    expect(links[2]).toHaveTextContent('thuộc thêm, 7 ngày qua')
    expect(links[2]!.querySelector('[aria-hidden="true"].md\\:hidden')).toHaveTextContent('7 ngày')
  })

  it('gives the words the room of the ring, the flame and the bars below 1024 px at the large text size', async () => {
    const { container } = await draw({ streak: { current: 4, longest: 21, week: weekOf(3, 3) } })
    const streak = container.querySelector('[data-part="tray/streak"]')!
    for (const picture of [streak.querySelector('svg')!, container.querySelector('[data-part="tray/learned"] [data-slot="progress-ring"]')!, container.querySelector('[data-slot="week-sparkline"]')!]) expect(picture).toHaveClass('large-type:max-lg:hidden')
    expect(within(streak as HTMLElement).getByText('4 ngày')).toHaveClass('whitespace-nowrap')
  })

  it('shows the streak with its record and this week from Monday, the studied days filled and today ringed (ST-C-HOME-STREAK)', async () => {
    const { container } = await draw({ streak: { current: 4, longest: 21, week: weekOf(3, 3) } })
    const streak = container.querySelector('[data-part="tray/streak"]')!
    expect(streak).toHaveTextContent(/4 ngày liên tiếp/)
    expect(streak).toHaveTextContent(/Kỷ lục 21/)
    const week = streak.querySelector('[data-part="tray/streak/week"]')!
    expect(week).toHaveAttribute('aria-hidden', 'true')
    expect(week.querySelectorAll('[data-slot="streak-day"]')).toHaveLength(3)
    expect([...week.children].map((day) => day.textContent)).toEqual(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'])
    expect(week.children[3]!.firstElementChild).toHaveClass('ring-rail-fill')
    const dots = streak.querySelector('[data-part="tray/streak/dots"]')!
    expect([...dots.children].filter((dot) => dot.classList.contains('bg-rail-fill'))).toHaveLength(3)
  })

  it('draws a 7-day SVG sparkline with full-height ghost tracks and value bars using fill tokens and no inline styles (M30 Q30.3)', async () => {
    const { container } = await draw()
    const svg = container.querySelector('svg[data-slot="week-sparkline"]')!
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('viewBox', '0 0 84 28')
    const tracks = [...svg.querySelectorAll('rect[data-slot="sparkline-track"]')]
    expect(tracks).toHaveLength(7)
    expect(tracks.every((track) => track.classList.contains('fill-muted') && track.getAttribute('height') === '24')).toBe(true)
    const bars = [...svg.querySelectorAll('rect[data-slot="sparkline-bar"]')]
    expect(bars).toHaveLength(7)
    expect(bars.filter((bar) => bar.classList.contains('fill-rail-fill'))).toHaveLength(5)
    expect(bars.filter((bar) => bar.classList.contains('fill-rail'))).toHaveLength(2)
    expect(bars[1]).toHaveAttribute('height', '4')
    expect(bars[2]).toHaveAttribute('height', '24')
    expect(bars.every((bar) => !bar.hasAttribute('style'))).toBe(true)
  })

  it('reads 0 with nothing filled, no learning cue and no record before the first study day (ST-C-HOME-HABIT-NEW)', async () => {
    const { container } = await draw({ learned: { count: 0, learningCount: 0, percent: 0 }, streak: { current: 0, longest: 0, week: weekOf(0, 6) }, weekLearned: 0, weekDays: [] })
    const streak = container.querySelector('[data-part="tray/streak"]')!
    expect(streak).toHaveTextContent(/0 ngày liên tiếp/)
    expect(streak).not.toHaveTextContent(/Kỷ lục/)
    expect(streak.querySelectorAll('[data-slot="streak-day"]')).toHaveLength(0)
    expect(container.querySelector('[data-part="tray/learned"]')).not.toHaveTextContent(/đang học/)
    expect(container.querySelector('[data-part="tray/gain"]')).toHaveTextContent(/^0 thẻ/)
    expect(container.querySelector('[data-part="tray/learned"] [data-slot="progress-ring-value"]')).toBeNull()
    const tracks = [...container.querySelectorAll('svg[data-slot="week-sparkline"] rect[data-slot="sparkline-track"]')]
    expect(tracks).toHaveLength(7)
    const bars = [...container.querySelectorAll('svg[data-slot="week-sparkline"] rect[data-slot="sparkline-bar"]')]
    expect(bars).toHaveLength(7)
    expect(bars.every((bar) => bar.classList.contains('fill-rail') && bar.getAttribute('height') === '4')).toBe(true)
  })
})
