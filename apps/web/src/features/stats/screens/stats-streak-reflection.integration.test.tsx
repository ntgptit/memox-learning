import { act, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearReadCache } from '@/shared/hooks/use-live-read'
import { activity, progress, studyFixture } from '../../../../tests/study-reflection-fixture'
import { renderWithRouter } from '../../../../tests/router'
import { STATS_TABLES } from '../data/stats-reader'
import { STUDY_STREAK_TABLES } from '../data/study-streak'
import { TODAY_CARDS_TABLES } from '../data/today-cards'
import { WEEK_LEARNED_TABLES } from '../data/week-learned'
import { LATEST_DAY_SUMMARY_TABLES } from '../data/latest-day-summary'
import { StatsScreen } from './stats-screen'
import { StreakScreen } from './streak-screen'

const mock = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('@/infrastructure/powersync/use-local-database', () => ({ useLocalDatabase: () => mock.db }))
beforeEach(() => clearReadCache())

describe('statistics reflect live SQLite writes', () => {
  it('watches the tables each reader depends on', () => {
    for (const tables of [STATS_TABLES, STUDY_STREAK_TABLES, TODAY_CARDS_TABLES, WEEK_LEARNED_TABLES, LATEST_DAY_SUMMARY_TABLES]) {
      expect(tables).toEqual(expect.arrayContaining(['study_days', 'study_day_pair_stats']))
    }
    for (const tables of [STATS_TABLES, TODAY_CARDS_TABLES, WEEK_LEARNED_TABLES, LATEST_DAY_SUMMARY_TABLES]) expect(tables).toContain('study_day_cards')
    expect(STATS_TABLES).toContain('card_progress')
  })
  it('refreshes time, reviews, learned, recall and boxes', async () => {
    const { db, cards } = await studyFixture()
    mock.db = db
    const { container } = await renderWithRouter(<StatsScreen />)
    await screen.findByRole('heading', { name: 'Hộp ôn của 3 thẻ' })
    const figures = container.querySelector('[data-part="stats"]')!
    expect(figures).toHaveTextContent('0 phút')
    const bars = container.querySelectorAll('[data-part="sec/chartbars"] li')
    expect(bars.length).toBeGreaterThan(0)
    for (const bar of bars) expect(bar).toHaveAttribute('aria-label', expect.stringContaining('0 phút'))
    expect(figures).toHaveTextContent('—')
    expect(screen.getByRole('listitem', { name: 'Mới: 3 thẻ' })).toBeInTheDocument()
    await act(async () => {
      await progress(db, cards[0]!, 1)
      await progress(db, cards[1]!, 100)
      await activity(db, cards)
    })
    await waitFor(() => expect(figures).toHaveTextContent('5 phút'))
    expect(figures.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('2')
    expect(figures.querySelector('[data-part="stats/stat-3"]')).toHaveTextContent('1')
    expect(figures.querySelector('[data-part="stats/stat-4"]')).toHaveTextContent('50')
    expect(screen.getByRole('listitem', { name: 'Đã thuộc: 1 thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Hộp 1: 1 thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Mới: 1 thẻ' })).toBeInTheDocument()
  })
  it('refreshes streak figures and today detail', async () => {
    const { db, cards } = await studyFixture()
    mock.db = db
    const { container } = await renderWithRouter(<StreakScreen />)
    await screen.findByText('Hôm nay chưa học')
    await act(async () => activity(db, cards))
    await waitFor(() => expect(container.querySelector('[data-part="stats/stat"]')).toHaveTextContent('1 ngày'))
    expect(container.querySelector('[data-part="stats/stat-2"]')).toHaveTextContent('1 ngày')
    expect(container.querySelector('[data-part="stats/stat-3"]')).toHaveTextContent('1 ngày')
    const detail = container.querySelector('[data-part="day"]')!
    expect(within(detail as HTMLElement).getByText('Lượt trả lời thẻ').nextElementSibling).toHaveTextContent('3')
    expect(within(detail as HTMLElement).getByText('Phút học').nextElementSibling).toHaveTextContent('5')
    expect(screen.getByRole('button', { name: /đã học.*hôm nay/ })).toBeInTheDocument()
  })
})

