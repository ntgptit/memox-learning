import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { AttemptResult } from '../domain/exam-model'

import { ExamResultView, type ExamResultViewProps } from './exam-result-view'

const result: AttemptResult = {
  attempt: { id: 'a3', examId: 'e1', versionId: 'v1', mode: 'mock', skill: null, status: 'submitted', startedAt: '', deadlineAt: null, submittedAt: '', trial: false },
  exam: { code: '102', title: 'TOPIK I kỳ 102' },
  version: 1,
  isCurrentVersion: false,
  blueprintVersion: 1,
  scaleVersion: 1,
  totalScore: 168,
  maxScore: 200,
  correctCount: 2,
  answeredCount: 3,
  questionCount: 4,
  level: 2,
  levelBands: [],
  durationMs: 5_530_000,
  sectionBudgets: {},
  sections: [{ skill: 'reading', score: 86, maxScore: 100, correct: 31, total: 40, answered: 38, timeMs: 0 }],
  questions: [
    { ref: 'q1', number: 1, skill: 'reading', answer: 1, answered: true, correct: true, points: 2, awarded: 2, timeMs: 0, rightAnswer: 1, explanation: '' },
    { ref: 'q2', number: 2, skill: 'reading', answer: 1, answered: true, correct: false, points: 2, awarded: 0, timeMs: 0, rightAnswer: 2, explanation: '' },
    { ref: 'q3', number: 3, skill: 'reading', answer: null, answered: false, correct: false, points: 2, awarded: 0, timeMs: 0, rightAnswer: 2, explanation: '' },
  ],
  transcripts: {},
  groups: [],
  marks: [],
}

function props(overrides: Partial<ExamResultViewProps> = {}): ExamResultViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    result,
    recent: { points: [], change: 13 },
    trialScope: null,
    review: (search = {}) => ({ to: '/exams/attempts/$attemptId/review', params: { attemptId: 'a3' }, search }),
    again: { to: '/exams/$examId', params: { examId: 'e1' }, search: { tab: 'history' } },
    ...overrides,
  }
}

describe('ExamResultView (S28, SCR-C-EXAM-RESULT)', () => {
  it('shows the score with the maximum, the change, the level and each part (ST-C-EXAM-RESULT-LOADED, -OLDER-VERSION)', async () => {
    const { container } = await renderWithRouter(<ExamResultView {...props()} />)
    expect(await screen.findByRole('heading', { name: /168\s*trên 200 điểm/ })).toBeInTheDocument()
    expect(screen.getByText('Ước tính đạt cấp 2.')).toBeInTheDocument()
    expect(screen.getByText('Cao hơn lượt trước 13 điểm.')).toBeInTheDocument()
    expect(screen.getByText('31 trên 40 câu đúng, bỏ trống 2')).toBeInTheDocument()
    expect(screen.getByText(/bản đề cũ/)).toBeInTheDocument()
    const band = container.querySelector('[data-part="band"]')
    expect(band).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam', 'rounded-4xl')
    expect(band).not.toHaveAttribute('data-object')
    expect(container.firstElementChild).toHaveClass('bg-background')
    expect(container.querySelector('[data-slot="section-surface"]')).toBeNull()
    expect(container.querySelector('[data-part="band/stats"]')).not.toHaveClass('bg-card')
    expect(container.querySelector('[data-part="sections"]')).not.toBeNull()
    expect(container.querySelector('#exam-result-sections')).toHaveClass('sr-only', 'type-heading')
    expect(container.querySelector('[data-part="map"]')).toHaveClass('h-full')
    expect(container.querySelector('[data-part="map"] [data-filter-bar]')).not.toBeNull()
    assertScreenContracts(container)
  })

  it('reviews the attempt and opens one question (ACT-C-EXAM-RESULT-REVIEW, -OPEN-Q)', async () => {
    await renderWithRouter(<ExamResultView {...props()} />)
    const reviewLink = await screen.findByRole('link', { name: 'Xem lại bài làm' })
    expect(reviewLink).toHaveAttribute('href', '/exams/attempts/a3/review')
    expect(reviewLink).toHaveClass('bg-primary')
    expect(screen.getByRole('link', { name: 'Làm lại' })).not.toHaveClass('bg-primary')
    expect(screen.getByRole('link', { name: 'Xem lại bài làm' }).querySelector('[data-icon="inline-end"]')).toHaveClass('max-md:hidden')
    expect(screen.getByRole('link', { name: 'Xem lại câu 2, Sai' })).toHaveAttribute('href', '/exams/attempts/a3/review?q=2')
  })

  it('filters the questions by outcome, with an empty group (ACT-C-EXAM-RESULT-FILTER, ST-C-EXAM-RESULT-FILTERED-EMPTY)', async () => {
    await renderWithRouter(<ExamResultView {...props({ result: { ...result, questions: result.questions.slice(0, 1) } })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Sai 0' }))
    expect(screen.getByText('Không có câu nào trong nhóm này.')).toBeInTheDocument()
  })

  it('says time ran out, loading skeleton, and a failed read (ST-C-EXAM-RESULT-EXPIRED, -LOADING, -ERROR)', async () => {
    const first = await renderWithRouter(<ExamResultView {...props({ result: { ...result, attempt: { ...result.attempt, status: 'expired' } } })} />)
    expect(await screen.findByText('Hết giờ: chấm theo các câu đã lưu')).toBeInTheDocument()
    assertScreenContracts(first.container)
    first.unmount()
    const loadingView = await renderWithRouter(<ExamResultView {...props({ status: 'loading', result: null })} />)
    const loading = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(loading).toHaveAttribute('aria-busy', 'true')
    expect(loadingView.container.firstElementChild).toHaveClass('bg-background')
    expect(loadingView.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(loadingView.container)
    loadingView.unmount()
    const errorView = await renderWithRouter(<ExamResultView {...props({ status: 'error', result: null })} />)
    expect(await screen.findByText('Không tải được kết quả')).toBeInTheDocument()
    expect(errorView.container.querySelector('[data-slot="skeleton"]')).toBeNull()
    expect(errorView.container.querySelector('[data-part="band"]')).toContainElement(screen.getByRole('heading', { level: 1, name: 'Kết quả' }))
    assertScreenContracts(errorView.container)
  })

  it('says whether a timed practice kept to its time, and nothing for an untimed one or the exam room', async () => {
    const practice = (settings: AttemptResult['attempt']['settings'], activeMs: number, timeLimitMs: number | null) => ({
      ...result,
      attempt: { ...result.attempt, mode: 'practice' as const, skill: 'reading' as const, settings, activeMs, timeLimitMs },
    })
    const timed = { practice: { timed: true, autoSubmit: false, checkEach: true } }
    const over = await renderWithRouter(<ExamResultView {...props({ result: practice(timed, 72_000, 60_000) })} />)
    expect(await screen.findByText('Vượt giờ 00:12')).toBeInTheDocument()
    over.unmount()
    const kept = await renderWithRouter(<ExamResultView {...props({ result: practice(timed, 45_000, 60_000) })} />)
    expect(await screen.findByText('Trong thời gian')).toBeInTheDocument()
    kept.unmount()
    const untimed = await renderWithRouter(<ExamResultView {...props({ result: practice({ practice: { timed: false, autoSubmit: false, checkEach: true } }, 72_000, null) })} />)
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByText(/Vượt giờ|Trong thời gian/)).not.toBeInTheDocument()
    untimed.unmount()
    await renderWithRouter(<ExamResultView {...props()} />)
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByText(/Vượt giờ|Trong thời gian/)).not.toBeInTheDocument()
  })

  it('rules the score against the level bands of the scale of the exam, none of them written in the screen (ST-C-EXAM-RESULT-LOADED)', async () => {
    const bands = [{ level: 2, minTotal: 140 }, { level: 1, minTotal: 80 }, { level: 0, minTotal: 0 }]
    await renderWithRouter(<ExamResultView {...props({ result: { ...result, totalScore: 120, level: 1, levelBands: bands } })} />)
    const ruler = await screen.findByRole('region', { name: 'Ngưỡng cấp của đề' })
    const rows = within(ruler).getAllByRole('listitem')
    expect(rows.map((row) => row.textContent)).toEqual(['Cấp 1từ 80 điểmĐạt', 'Cấp 2từ 140 điểmthiếu 20 điểmChưa đạt'])
    expect(screen.getByText('Ước tính đạt cấp 1.')).toBeInTheDocument()
    expect(within(ruler).getByText('Cấp độ là ước tính theo thang điểm của đề, không phải kết quả chính thức.')).toBeInTheDocument()
    expect(ruler.querySelector('.bg-rail .bg-rail-fill')).not.toBeNull()
    expect(ruler.querySelector('.bg-rail .bg-primary')).toBeNull()
  })

  it('reads a stored level 0 (the band below level 1) as no level reached, not "cấp 0"', async () => {
    const bands = [{ level: 1, minTotal: 80 }, { level: 0, minTotal: 0 }]
    await renderWithRouter(<ExamResultView {...props({ result: { ...result, totalScore: 0, level: 0, levelBands: bands } })} />)
    expect(await screen.findByText('Chưa đạt cấp nào')).toBeInTheDocument()
    expect(screen.queryByText('Ước tính đạt cấp 0.')).not.toBeInTheDocument()
  })

  it('says no level was reached only when the scale has level bands (ST-C-EXAM-RESULT-NO-BANDS)', async () => {
    const first = await renderWithRouter(<ExamResultView {...props({ result: { ...result, totalScore: 40, level: null, levelBands: [{ level: 1, minTotal: 80 }] } })} />)
    expect(await screen.findByText('Chưa đạt cấp nào')).toBeInTheDocument()
    first.unmount()
    const second = await renderWithRouter(<ExamResultView {...props({ result: { ...result, totalScore: 40, level: null } })} />)
    expect(await screen.findByRole('heading', { name: /40\s*trên 200 điểm/ })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Ngưỡng cấp của đề' })).not.toBeInTheDocument()
    expect(screen.queryByText('Chưa đạt cấp nào')).not.toBeInTheDocument()
    second.unmount()
    await renderWithRouter(<ExamResultView {...props()} />)
    expect(await screen.findByText('Ước tính đạt cấp 2.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Ngưỡng cấp của đề' })).not.toBeInTheDocument()
    expect(screen.getByText('Cấp độ là ước tính theo thang điểm của đề, không phải kết quả chính thức.')).toBeInTheDocument()
  })

  it('lists the weakest question groups, lowest share first, and leaves out the groups all right', async () => {
    const group = (ref: string, numbers: readonly number[]): AttemptResult['groups'][number] => ({
      ref, skill: 'reading', kind: 'none', body: '', media: null, audioStartMs: null, instruction: `[${numbers[0]}~${numbers.at(-1)}] 다음을 읽고 물음에 답하십시오.`, example: null, format: null,
      questions: numbers.map((number) => ({ ref: `q${number}`, number, type: 'mcq', prompt: '', points: 2, media: null, options: [], stemBoxes: [], optionColumns: 1 })),
    })
    await renderWithRouter(<ExamResultView {...props({ result: { ...result, groups: [group('g1', [1]), group('g2', [2, 3])] } })} />)
    const weak = await screen.findByRole('region', { name: 'Nhóm câu yếu nhất' })
    const rows = within(weak).getAllByRole('listitem')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toHaveTextContent('Câu 2–3')
    expect(rows[0]).toHaveTextContent('0 trên 2 câu đúng')
    expect(within(rows[0] as HTMLElement).getByText('다음을 읽고 물음에 답하십시오.').closest('[lang="ko"]')).not.toBeNull()
  })

  it('draws each recent attempt at its true share of the scale: a zero has no bar, only the baseline (UI-C-008)', async () => {
    const point = (attemptId: string, totalScore: number) => ({ attemptId, submittedAt: '2026-12-01T03:00:00.000Z', totalScore, maxScore: 100, level: null })
    await renderWithRouter(<ExamResultView {...props({ recent: { points: [point('a1', 0), point('a2', 50), point('a3', 100), point('a4', 2), point('a5', 4)], change: null } })} />)
    const recent = await screen.findByRole('region', { name: 'Các lượt gần nhất' })
    const rows = [...recent.querySelectorAll('ol > li')]
    expect(rows).toHaveLength(5)
    const heights = rows.map((row) => row.querySelector<HTMLElement>('span[aria-hidden="true"]')?.style.height ?? null)
    expect(heights).toEqual([null, '50%', '100%', '2%', '4%'])
    expect(rows[0]).toHaveTextContent(/^0, /)
    expect(rows[0]?.querySelector('.sr-only')).toHaveClass('type-meta')
    expect(rows[2]?.querySelector('span[aria-hidden="true"]')).toHaveClass('bg-primary')
    expect(rows[1]?.querySelector('span[aria-hidden="true"]')).toHaveClass('bg-rail-fill-soft')
  })

  it('names both the wrong and the blank questions on the drill button, and drops its icon on phones so the label stays inside the pill (TPK-CLI-57)', async () => {
    await renderWithRouter(<ExamResultView {...props({ drill: { to: '/exams/attempts/$attemptId/drill', params: { attemptId: 'a3' } } })} />)
    const drill = await screen.findByRole('link', { name: 'Luyện lại 2 câu sai, bỏ trống' })
    expect(drill).toHaveAttribute('data-part', 'band/actions/drill')
    expect(drill.querySelector('svg')).toHaveClass('max-md:hidden')
  })
})
