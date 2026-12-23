import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { ExamReadinessBlock } from './exam-readiness-block'

describe('ExamReadinessBlock (WBS-EXM-P2-06)', () => {
  it('invites to set a goal with one short line and one button when no goal is set', async () => {
    const onConfigure = vi.fn()
    await renderWithRouter(<ExamReadinessBlock formatName="TOPIK I" target={null} readiness={null} onConfigure={onConfigure} />)

    expect(await screen.findByRole('region', { name: 'Đặt mục tiêu và ngày thi' })).toHaveTextContent('Biết còn thiếu bao nhiêu điểm và nên luyện dạng nào')
    fireEvent.click(screen.getByRole('button', { name: 'Đặt mục tiêu' }))
    expect(onConfigure).toHaveBeenCalled()
  })

  it('lies flat on the page, with or without a goal', async () => {
    const target = { id: 't1', formatId: 'f2', targetLevel: 4, targetScore: 150, examDate: null, dailyMinutes: 20, updatedAt: '2026-12-16T00:00:00.000Z' }
    const readiness = { examDay: null, currentScore: 120, targetScore: 150, maxScore: 200, scoreGap: 30, readinessPercent: 80, recommendedDailyMinutes: 25, topLeverages: [] }
    const { container, unmount } = await renderWithRouter(<ExamReadinessBlock formatName="TOPIK I" target={null} readiness={null} onConfigure={vi.fn()} />)
    await screen.findByRole('region')
    expect(container.querySelector('[data-surface]')).toBeNull()
    unmount()
    const set = await renderWithRouter(<ExamReadinessBlock formatName="TOPIK I" target={target} readiness={readiness} onConfigure={vi.fn()} />)
    await screen.findByRole('region', { name: 'Độ sẵn sàng TOPIK I' })
    expect(set.container.querySelector('[data-surface]')).toBeNull()
  })

  it('opens the goal again from the block once it is set', async () => {
    const onConfigure = vi.fn()
    const target = { id: 't1', formatId: 'f2', targetLevel: 4, targetScore: 150, examDate: null, dailyMinutes: 20, updatedAt: '2026-12-16T00:00:00.000Z' }
    const readiness = { examDay: null, currentScore: 120, targetScore: 150, maxScore: 200, scoreGap: 30, readinessPercent: 80, recommendedDailyMinutes: 25, topLeverages: [] }
    await renderWithRouter(<ExamReadinessBlock formatName="TOPIK I" target={target} readiness={readiness} onConfigure={onConfigure} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Đổi mục tiêu' }))
    expect(onConfigure).toHaveBeenCalledOnce()
  })

  it('shows countdown, readiness bar, score gap, and 2 score boosters linking to Micro-Sprint', async () => {
    await renderWithRouter(
      <ExamReadinessBlock
        formatName="TOPIK II"
        target={{ id: 't1', formatId: 'f2', targetLevel: 4, targetScore: 150, examDate: '2027-01-27', dailyMinutes: 20, updatedAt: '2026-12-16T00:00:00.000Z' }}
        readiness={{
          examDay: { kind: 'upcoming', days: 42 },
          currentScore: 120,
          targetScore: 150,
          maxScore: 200,
          scoreGap: 30,
          readinessPercent: 80,
          recommendedDailyMinutes: 25,
          topLeverages: [
            { ref: 'g1', skill: 'reading', instruction: 'Đọc chọn tiêu đề chính', focus: '[1~2] Đọc chọn tiêu đề chính', accuracyPercent: 50, averageLostPoints: 4.5 },
            { ref: 'g2', skill: 'listening', instruction: 'Nghe hội thoại dài', focus: 'Nghe hội thoại dài', accuracyPercent: 40, averageLostPoints: 10 / 3 },
          ],
        }}
        onConfigure={vi.fn()}
      />,
    )

    expect(await screen.findByText('Còn 42 ngày tới kỳ thi')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Mức sẵn sàng hiện tại: 80%' })).toHaveAttribute('aria-valuenow', '80')
    expect(screen.getByText('Ước tính hiện tại 120 điểm · Còn thiếu 30 điểm để đạt mục tiêu 150')).toBeInTheDocument()
    expect(screen.getByText('2 dạng bài giúp tăng điểm nhanh nhất').textContent).toBe('2 dạng bài giúp tăng điểm nhanh\u00a0nhất')
    const jumpLinks = screen.getAllByRole('link', { name: /Luyện ngay/ })
    expect(jumpLinks).toHaveLength(2)
    expect(jumpLinks[0]).toHaveAttribute('href', expect.stringContaining('/exams/sprint'))
    expect(new URL(jumpLinks[0]!.getAttribute('href') ?? '', 'http://x').searchParams.get('focus')).toBe('[1~2] Đọc chọn tiêu đề chính')
    expect(screen.getByText(/Trung bình mất 4,5 điểm\/đề/)).toBeInTheDocument()
    expect(screen.getByText(/Trung bình mất 3,3 điểm\/đề/)).toBeInTheDocument()
  })

  it('says the exam day has passed instead of counting it as today', async () => {
    const readiness = { currentScore: null, targetScore: 190, maxScore: null, scoreGap: null, readinessPercent: 0, recommendedDailyMinutes: 15, topLeverages: [] }
    const target = { id: 't1', formatId: 'f2', targetLevel: 5, targetScore: null, examDate: '2026-11-01', dailyMinutes: 15, updatedAt: '2026-12-16T00:00:00.000Z' }
    const { unmount } = await renderWithRouter(<ExamReadinessBlock formatName="TOPIK II" target={target} readiness={{ ...readiness, examDay: { kind: 'past' } }} onConfigure={vi.fn()} />)
    expect(await screen.findByText('Ngày thi đã qua')).toBeInTheDocument()
    expect(screen.queryByText('Ngày thi là hôm nay!')).not.toBeInTheDocument()
    unmount()
    await renderWithRouter(<ExamReadinessBlock formatName="TOPIK II" target={target} readiness={{ ...readiness, examDay: { kind: 'today' } }} onConfigure={vi.fn()} />)
    expect(await screen.findByText('Ngày thi là hôm nay!')).toBeInTheDocument()
  })

  describe('without enough data', () => {
    const target = { id: 't1', formatId: 'f2', targetLevel: 4, targetScore: null, examDate: null, dailyMinutes: 15, updatedAt: '2026-12-16T00:00:00.000Z' }
    const base = { examDay: null, maxScore: null, scoreGap: null, readinessPercent: 0, recommendedDailyMinutes: 15, topLeverages: [] }

    it('asks for a mock exam and shows no readiness bar when there is no result yet', async () => {
      await renderWithRouter(<ExamReadinessBlock formatName="TOPIK II" target={target} readiness={{ ...base, currentScore: null, targetScore: 150 }} onConfigure={vi.fn()} />)
      expect(await screen.findByText('Làm 1 đề thi để MemoX ước tính điểm hiện tại (mục tiêu 150 điểm).')).toBeInTheDocument()
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    })

    it('says the level has no threshold, without a bar, when the score is known', async () => {
      await renderWithRouter(<ExamReadinessBlock formatName="TOPIK II" target={target} readiness={{ ...base, currentScore: 120, targetScore: null }} onConfigure={vi.fn()} />)
      expect(await screen.findByText(/Chưa có ngưỡng điểm cho cấp 4/)).toBeInTheDocument()
      expect(screen.getByText(/Ước tính hiện tại 120 điểm/)).toBeInTheDocument()
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    })

    it('names both gaps when there is neither a result nor a threshold', async () => {
      await renderWithRouter(<ExamReadinessBlock formatName="TOPIK II" target={target} readiness={{ ...base, currentScore: null, targetScore: null }} onConfigure={vi.fn()} />)
      expect(await screen.findByText(/Chưa có kết quả bài thi và chưa có ngưỡng điểm cho cấp 4/)).toBeInTheDocument()
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    })
  })
})
