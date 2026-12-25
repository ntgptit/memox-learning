import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import type { ResultQuestion } from '../domain/exam-model'

import { ExamTimePacing } from './exam-time-pacing'

vi.mock('@/shared/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/ui')>()
  return {
    ...actual,
    AppLink: ({ children, className, search }: { children?: React.ReactNode; className?: string; search?: { q?: number } }) => (
      <a href={search?.q === undefined ? '#' : `#q-${search.q}`} className={className}>
        {children}
      </a>
    ),
  }
})

function makeQuestion(number: number, answered: boolean, correct: boolean, timeMs: number): ResultQuestion {
  return {
    ref: `q-${number}`,
    number,
    skill: 'reading',
    points: 2,
    awarded: correct ? 2 : 0,
    answered,
    answer: answered ? 1 : null,
    correct,
    rightAnswer: 1,
    explanation: '',
    timeMs,
  }
}

describe('ExamTimePacing', () => {
  it('renders pacing summary, buckets, and clickable time-trap links', () => {
    const questions: ResultQuestion[] = [
      makeQuestion(1, true, true, 30_000),
      makeQuestion(2, true, true, 90_000),
      makeQuestion(3, true, false, 10_000),
      makeQuestion(4, true, false, 120_000),
    ]
    renderWithIntl(
      <ExamTimePacing
        questions={questions}
        sectionBudgets={{ reading: 240 }}
        review={(search) => ({ to: '/exams/attempts/$attemptId/review', params: { attemptId: 'att-1' }, search })}
      />,
    )
    expect(screen.getByText('Nhịp độ làm bài')).toBeInTheDocument()
    expect(screen.getByText(/1 câu bẫy thời gian/)).toBeInTheDocument()
    expect(screen.getByText('Nhanh & Đúng')).toBeInTheDocument()
    expect(screen.getByText('Bẫy thời gian')).toBeInTheDocument()
    const trapLink = screen.getByRole('link', { name: /Câu 4/ })
    expect(trapLink).toHaveAttribute('href', '#q-4')
  })

  it('counts every question in exactly one tile, wrong at a normal pace and unanswered included', () => {
    const questions: ResultQuestion[] = [
      makeQuestion(1, true, true, 30_000),
      makeQuestion(2, true, false, 60_000),
      makeQuestion(3, false, false, 60_000),
      makeQuestion(4, true, false, 120_000),
    ]
    renderWithIntl(
      <ExamTimePacing
        questions={questions}
        sectionBudgets={{ reading: 240 }}
        review={(search) => ({ to: '/exams/attempts/$attemptId/review', params: { attemptId: 'att-1' }, search })}
      />,
    )
    const tiles = screen.getByText('Nhanh & Đúng').closest('ul')
    if (tiles === null) throw new Error('no tiles')
    const counts = Array.from(tiles.querySelectorAll('li'), (tile) => Number(tile.lastElementChild?.textContent))
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(questions.length)
    expect(screen.getByText('Sai, nhịp bình thường').closest('li')).toHaveTextContent('1')
    expect(screen.getByText('Chưa trả lời').closest('li')).toHaveTextContent('1')
  })

  it('stacks the buckets in one column while the card is narrow, two from the xs container width', () => {
    const questions: ResultQuestion[] = [makeQuestion(1, true, true, 30_000), makeQuestion(2, true, false, 120_000)]
    const { container } = renderWithIntl(
      <ExamTimePacing
        questions={questions}
        sectionBudgets={{ reading: 150 }}
        review={(search) => ({ to: '/exams/attempts/$attemptId/review', params: { attemptId: 'att-1' }, search })}
      />,
    )
    expect(container.querySelector('[data-part="pacing"]')).toHaveClass('@container')
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    expect(screen.getByText('Nhanh & Đúng').closest('li')).not.toHaveClass('bg-success-muted')
    expect(screen.getByText('Nhanh & Đúng').closest('ul')).toHaveClass('grid-cols-1', '@xs:grid-cols-2')
  })

  it('returns null when no question has timing data', () => {
    const { container } = renderWithIntl(
      <ExamTimePacing
        questions={[makeQuestion(1, true, true, 0)]}
        sectionBudgets={{ reading: 60 }}
        review={() => ({ to: '/exams/attempts/$attemptId/review', params: { attemptId: 'att-1' }, search: {} })}
      />,
    )
    expect(container.firstChild).toBeNull()
  })
})
