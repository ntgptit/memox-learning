import { getDefaultNormalizer, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import type { StatsModel } from '../screens/stats-model'

import type { StatsViewProps } from './stats-types'
import { StatsView } from './stats-view'

const exact = { normalizer: getDefaultNormalizer({ collapseWhitespace: false }) }

const DAYS = ['2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']

const model = (overrides: Partial<StatsModel> = {}): StatsModel => ({
  figures: { studyMs: 192 * 60_000, change: 0.18, reviews: 248, learned: 36, recall: 0.86 },
  chart: { unit: 'day', from: DAYS[0]!, columns: DAYS.map((day, index) => ({ start: day, end: day, minutes: index === 13 ? 29 : 10, last: index === 13 })), top: 40, empty: false },
  boxes: { total: 170, byBox: { 0: 15, 1: 28, 2: 30, 3: 20, 4: 20, 5: 15, 6: 14, 7: 10, 100: 18 } },
  streak: { current: 15, longest: 32, daysInMonth: 9 },
  exams: { count: 3, latest: { score: 168, max: 200 }, change: 13 },
  pairs: [],
  ...overrides,
})

const draw = (props: Partial<StatsViewProps> = {}) =>
  renderWithRouter(<StatsView status="ready" model={model()} period={2} onPeriodChange={vi.fn()} pair="all" onPairChange={vi.fn()} {...props} />)

describe('StatsView (S37, SCR-C-STATS)', () => {
  it('announces loading (ST-C-STATS-LOADING) and says when the statistics cannot be read (ST-C-STATS-ERROR)', async () => {
    const { container } = await draw({ status: 'loading', model: null })
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Phút học mỗi ngày' })).toBeNull()
    assertScreenContracts(container)
  })

  it('says when the statistics cannot be read (ST-C-STATS-ERROR)', async () => {
    const { container } = await draw({ status: 'error', model: null })
    expect(screen.getByText('Chưa đọc được thống kê trên máy này.')).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('draws the period, the four figures, the chart, the review boxes and the rows (ST-C-STATS-LOADED)', async () => {
    const { container } = await draw()
    expect(screen.getByRole('heading', { level: 1, name: 'Tiến độ' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: '2 tuần', selected: true })).toBeInTheDocument()
    const figures = screen.getByLabelText('Số liệu của 2 tuần')
    expect(within(figures).getByText('3 giờ 12 phút')).toBeInTheDocument()
    expect(within(figures).getByText('Thời gian học, hơn 2 tuần trước 18%', exact)).toBeInTheDocument()
    expect(within(figures).getByText('86%', exact)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Phút học mỗi ngày' })).toBeInTheDocument()
    expect(screen.getByText('26/11 đến hôm nay')).toBeInTheDocument()
    expect(screen.getByText('Cao nhất: 29 phút')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hộp ôn của 170 thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('listitem', { name: 'Đã thuộc: 18 thẻ' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /15 ngày liên tiếp/ })).toHaveAttribute('href', '/stats/streak')
    expect(screen.getByRole('link', { name: /Luyện thi/ })).toHaveAttribute('href', '/exams/history')
    expect(screen.getByText('3 lượt làm bài thi trong khoảng này, gần nhất 168/200, tăng 13 điểm')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Học' })).toHaveAttribute('href', '/study')
    assertScreenContracts(container)
  })

  it('reads 0 phút, "—" and a line saying nothing was studied, with every column still drawn (ST-C-STATS-EMPTY)', async () => {
    const { container } = await draw({
      model: model({
        figures: { studyMs: 0, change: null, reviews: 0, learned: 0, recall: null },
        chart: { unit: 'day', from: DAYS[0]!, columns: DAYS.map((day, index) => ({ start: day, end: day, minutes: 0, last: index === 13 })), top: 2, empty: true },
      }),
    })
    expect(screen.getByText('0 phút')).toBeInTheDocument()
    expect(screen.getByText('Thời gian học')).toBeInTheDocument()
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText('Chưa học trong khoảng này. Mỗi cột là 0 phút.')).toBeInTheDocument()
    expect(screen.queryByText(/Cao nhất:/)).toBeNull()
    expect(screen.getByRole('link', { name: 'Học hôm nay' })).toHaveAttribute('href', '/study/today')
    expect(within(screen.getByRole('group', { name: /Phút học mỗi ngày/ })).getAllByRole('listitem')).toHaveLength(14)
    assertScreenContracts(container)
  })

  it('hides the box block without cards and keeps the streak row (ST-C-STATS-NO-CARDS); no exam row without a graded exam', async () => {
    const { container } = await draw({ model: model({ boxes: null, exams: null }) })
    expect(screen.queryByRole('heading', { name: /Hộp ôn/ })).toBeNull()
    expect(screen.getByRole('link', { name: /15 ngày liên tiếp/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Luyện thi/ })).toBeNull()
    assertScreenContracts(container)
  })

  it('changes the period (ACT-C-STATS-PERIOD)', async () => {
    const onPeriodChange = vi.fn()
    await draw({ onPeriodChange })
    await userEvent.click(screen.getByRole('tab', { name: '12 tuần' }))
    expect(onPeriodChange).toHaveBeenCalledWith(12)
  })

  it('shows the pair filter only from two pairs (ST-C-STATS-PAIR-FILTER, ACT-C-STATS-PAIR)', async () => {
    const { unmount } = await draw()
    expect(screen.queryByRole('combobox', { name: 'Cặp ngôn ngữ' })).toBeNull()
    unmount()
    const onPairChange = vi.fn()
    await draw({
      onPairChange,
      model: model({
        pairs: [
          { value: '1-2', label: 'English – Vietnamese' },
          { value: '2-3', label: 'Vietnamese – Japanese' },
        ],
      }),
    })
    const pairTrigger = screen.getByRole('combobox', { name: 'Cặp ngôn ngữ' })
    expect(pairTrigger).toHaveAttribute('data-size', 'sm')
    await userEvent.click(pairTrigger)
    await userEvent.click(await screen.findByRole('option', { name: 'Vietnamese – Japanese' }))
    expect(onPairChange).toHaveBeenCalledWith('2-3')
  })

  it('writes every second day on a phone at the large text size and always writes today (defect 2026-12-24-stats-day-numbers-run-together-at-large-text)', async () => {
    const { container } = await draw()
    const days = [...container.querySelectorAll('[data-part="sec/chartx"] > span')]
    const dropped = days.flatMap((day, index) => (day.classList.contains('large-type:max-md:invisible') ? [index] : []))
    expect(dropped).toEqual([0, 2, 4, 6, 8, 10, 12])
    expect(days.some((day) => day.classList.contains('max-md:invisible'))).toBe(false)
  })

  it('names a column on the line under the title when the arrow keys reach it, and keeps it named when pressed (ACT-C-STATS-COLUMN)', async () => {
    await draw()
    const columns = within(screen.getByRole('group', { name: /Phút học mỗi ngày/ })).getAllByRole('listitem')
    const today = columns[13]!
    expect(today).toHaveAccessibleName('T4, 9/12 · 29 phút')
    await userEvent.click(today)
    expect(screen.getByText('T4, 9/12 · 29 phút', { selector: 'p' })).toBeInTheDocument()
    await userEvent.click(document.body)
    expect(screen.getByText('T4, 9/12 · 29 phút', { selector: 'p' })).toBeInTheDocument()
    const chart = screen.getByRole('group', { name: /Phút học mỗi ngày/ })
    chart.focus()
    await userEvent.keyboard('{Home}')
    expect(screen.getByText('T5, 26/11 · 10 phút', { selector: 'p' })).toBeInTheDocument()
    expect(chart).toHaveAttribute('aria-activedescendant', columns[0]!.id)
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByText('T6, 27/11 · 10 phút', { selector: 'p' })).toBeInTheDocument()
  })
})
