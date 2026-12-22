import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { studyStreakOf } from '../domain/study-streak'
import { moveDay, streakModel } from '../screens/streak-model'

import { StreakView, type StreakViewProps } from './streak-view'

const TODAY = '2026-12-09'
const december = { year: 2026, month: 11 }
const activity = new Map([
  ['2026-12-01', { answers: 12, studyMs: 9 * 60_000, exam: false }],
  ['2026-12-02', { answers: 0, studyMs: 0, exam: true }],
  ['2026-12-08', { answers: 3, studyMs: 60_000, exam: false }],
  ['2026-12-09', { answers: 20, studyMs: 18 * 60_000, exam: false }],
])
const read = { streak: studyStreakOf(['2026-12-01', '2026-12-02', '2026-12-08', '2026-12-09'], TODAY), activity, firstStudyDay: '2026-11-30' }

function Harness(props: Partial<StreakViewProps>) {
  const [selected, setSelected] = useState(TODAY)
  return (
    <StreakView
      status="ready"
      model={streakModel(read, december, selected, TODAY)}
      onPrevious={vi.fn()}
      onNext={vi.fn()}
      onSelect={setSelected}
      onKey={(key) => moveDay(selected, key, december, TODAY)}
      {...props}
    />
  )
}

describe('StreakView (S38, SCR-C-STREAK)', () => {
  it('announces loading (ST-C-STREAK-LOADING) and says when the days cannot be read (ST-C-STREAK-ERROR)', async () => {
    const loadingView = await renderWithRouter(<StreakView status="loading" model={null} onPrevious={vi.fn()} onNext={vi.fn()} onSelect={vi.fn()} onKey={() => null} />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    assertScreenContracts(loadingView.container)
    loadingView.unmount()
    const errorView = await renderWithRouter(<StreakView status="error" model={null} onPrevious={vi.fn()} onNext={vi.fn()} onSelect={vi.fn()} onKey={() => null} />)
    expect(screen.getByText('Chưa đọc được thống kê trên máy này.')).toBeInTheDocument()
    assertScreenContracts(errorView.container)
  })

  it('names the month in English', async () => {
    await renderWithRouter(<Harness />, '/', { locale: 'en' })
    expect(screen.getByRole('grid', { name: 'December 2026' })).toBeInTheDocument()
  })

  it('draws the three figures, the month and the rule (ST-C-STREAK-LOADED)', async () => {
    const { container } = await renderWithRouter(<Harness />)
    expect(screen.getByRole('heading', { level: 1, name: 'Chuỗi ngày học' })).toBeInTheDocument()
    expect(screen.getByText('Chuỗi hiện tại').nextSibling).toHaveTextContent('2 ngày')
    expect(screen.getByText('Học trong tháng 12').nextSibling).toHaveTextContent('4 ngày')
    const grid = screen.getByRole('grid', { name: 'Tháng 12, 2026' })
    expect(within(grid).getByRole('button', { name: '2/12: đã học, có làm bài thi' })).toBeInTheDocument()
    expect(within(grid).getByRole('button', { name: '9/12: đã học (hôm nay)' })).toHaveAttribute('aria-current', 'date')
    expect(within(grid).getByRole('button', { name: '10/12: không học' })).toBeDisabled()
    expect(screen.getByText('Đã học')).toBeInTheDocument()
    expect(screen.getByText('Đang chọn')).toBeInTheDocument()
    expect(screen.getByText('Có làm bài thi')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hôm nay' })).toBeNull()
    expect(screen.getByText(/Một ngày được tính khi/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tiến độ' })).toHaveAttribute('href', '/stats')
    assertScreenContracts(container)
  })

  it('details the chosen day (ACT-C-STREAK-SELECT-DAY, ST-C-STREAK-DAY-DETAIL)', async () => {
    await renderWithRouter(<Harness />)
    expect(screen.getByText('Thuộc chuỗi').nextSibling).toHaveTextContent('2 ngày (8/12 – 9/12)')
    await userEvent.click(screen.getByRole('button', { name: '1/12: đã học' }))
    expect(screen.getByText('Lượt trả lời thẻ').nextSibling).toHaveTextContent('12')
    expect(screen.getByText('Thuộc chuỗi').nextSibling).toHaveTextContent('2 ngày (1/12 – 2/12)')
    await userEvent.click(screen.getByRole('button', { name: '3/12: không học' }))
    expect(screen.getByText('Không học ngày này')).toBeInTheDocument()
  })

  it('moves the chosen day with the arrow keys, one tab stop in the grid (ACT-C-STREAK-KEYS)', async () => {
    await renderWithRouter(<Harness />)
    const today = screen.getByRole('button', { name: '9/12: đã học (hôm nay)' })
    expect(today).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('button', { name: '8/12: đã học' })).toHaveAttribute('tabindex', '-1')
    today.focus()
    await userEvent.keyboard('{ArrowUp}')
    expect(screen.getByRole('button', { name: '2/12: đã học, có làm bài thi' })).toHaveFocus()
    expect(screen.getByText('Làm bài thi').nextSibling).toHaveTextContent('Có')
  })

  it('changes the month, the next one only up to this month (ACT-C-STREAK-PREV, ACT-C-STREAK-NEXT)', async () => {
    const onPrevious = vi.fn()
    await renderWithRouter(<Harness onPrevious={onPrevious} />)
    expect(screen.getByRole('button', { name: 'Tháng sau' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Tháng trước' }))
    expect(onPrevious).toHaveBeenCalled()
  })

  it('offers a Today jump button on earlier months (ACT-C-STREAK-TODAY)', async () => {
    const onToday = vi.fn()
    const november = { year: 2026, month: 10 }
    await renderWithRouter(
      <StreakView
        status="ready"
        model={streakModel(read, november, '2026-11-30', TODAY)}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onToday={onToday}
        onSelect={vi.fn()}
        onKey={() => null}
      />,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Hôm nay' }))
    expect(onToday).toHaveBeenCalledTimes(1)
  })

  it('links to Today when today has no activity yet (ACT-C-STREAK-STUDY-TODAY)', async () => {
    const idleRead = { streak: studyStreakOf(['2026-12-08'], TODAY), activity: new Map([['2026-12-08', { answers: 3, studyMs: 60_000, exam: false }]]), firstStudyDay: '2026-12-08' }
    const { container } = await renderWithRouter(
      <StreakView
        status="ready"
        model={streakModel(idleRead, december, TODAY, TODAY)}
        onPrevious={vi.fn()}
        onNext={vi.fn()}
        onToday={vi.fn()}
        onSelect={vi.fn()}
        onKey={() => null}
      />,
    )
    expect(screen.getByText('Hôm nay chưa học')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Bắt đầu học hôm nay' })).toHaveAttribute('href', '/study/today')
    assertScreenContracts(container)
  })
})
