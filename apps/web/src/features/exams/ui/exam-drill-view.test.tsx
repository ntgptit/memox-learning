import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamGroup } from '../domain/exam-model'
import type { WrongDrillStep } from '../domain/wrong-drill'

import { ExamDrillView } from './exam-drill-view'

vi.mock('@/shared/ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/shared/ui')>()
  return {
    ...actual,
    AppLink: ({ children, className, 'aria-label': ariaLabel }: { children?: React.ReactNode; className?: string; 'aria-label'?: string }) => (
      <a href="#result" aria-label={ariaLabel} className={className}>
        {children}
      </a>
    ),
  }
})

const GROUP: ExamGroup = {
  ref: 'g-1',
  skill: 'reading',
  kind: 'passage',
  instruction: '다음 글을 읽고 맞은 것을 고르십시오.',
  body: '',
  format: null,
  example: null,
  media: null,
  audioStartMs: null,
  questions: [
    {
      ref: 'q-1',
      number: 1,
      type: 'mcq',
      points: 2,
      prompt: '빈칸에 알맞은 것을 고르십시오.',
      stemBoxes: [],
      media: null,
      optionColumns: 2,
      options: [
        { position: 1, body: '사과', media: null },
        { position: 2, body: '바나나', media: null },
      ],
    },
  ],
}

const STEP: WrongDrillStep = {
  step: { group: GROUP, question: GROUP.questions[0]! },
  rightAnswer: 2,
  explanation: '정답은 2번입니다.',
  transcript: '',
  previousAnswer: 1,
}

describe('ExamDrillView', () => {
  it('renders active question, allows checking, and reveals explanation', () => {
    const onSelect = vi.fn()
    const onCheck = vi.fn(() => true)
    const { container } = renderWithIntl(
      <ExamDrillView
        status="ready"
        online
        onRetry={vi.fn()}
        title="TOPIK I"
        toResult={{ to: '/exams/attempts/$attemptId/result', params: { attemptId: 'att-1' } }}
        scope="wrong"
        onScopeChange={vi.fn()}
        steps={[STEP]}
        index={0}
        current={STEP}
        answers={{ 'q-1': { value: 2, checked: false, correct: null } }}
        summary={{ total: 1, answered: 0, conquered: 0, remaining: 1, accuracyPercent: 0 }}
        mediaUrls={{}}
        audio={null}
        onGoTo={vi.fn()}
        onSelect={onSelect}
        onCheck={onCheck}
        onReset={vi.fn()}
      />,
    )
    expect(screen.getByText('Đã chinh phục 0/1 câu')).toBeInTheDocument()
    expect(container.querySelector('[data-filter-bar]')).toHaveClass('bg-background')
    expect(container.querySelector('[data-filter-bar] [data-slot="tabs-list"]')).toHaveAttribute('data-variant', 'line')
    assertScreenContracts(container)
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(onCheck).toHaveBeenCalledOnce()
  })

  it('shows completion summary with restart button when all questions are checked', () => {
    const onReset = vi.fn()
    const { container } = renderWithIntl(
      <ExamDrillView
        status="ready"
        online
        onRetry={vi.fn()}
        title="TOPIK I"
        toResult={{ to: '/exams/attempts/$attemptId/result', params: { attemptId: 'att-1' } }}
        scope="wrong"
        onScopeChange={vi.fn()}
        steps={[STEP]}
        index={0}
        current={STEP}
        answers={{ 'q-1': { value: 2, checked: true, correct: true } }}
        summary={{ total: 1, answered: 1, conquered: 1, remaining: 0, accuracyPercent: 100 }}
        mediaUrls={{}}
        audio={null}
        onGoTo={vi.fn()}
        onSelect={vi.fn()}
        onCheck={vi.fn()}
        onReset={onReset}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành lượt luyện lại!' }))
    expect(screen.getByText('Hoàn thành lượt luyện lại!')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="action-group"]')).toHaveClass('justify-center')
    assertScreenContracts(container)
    fireEvent.click(screen.getByRole('button', { name: 'Luyện lại lần nữa' }))
    expect(onReset).toHaveBeenCalledOnce()
  })

  it('shows encouraging empty state, loading skeleton, and error alert cleanly', () => {
    const empty = renderWithIntl(
      <ExamDrillView
        status="ready"
        online
        onRetry={vi.fn()}
        title="TOPIK I"
        toResult={{ to: '/exams/attempts/$attemptId/result', params: { attemptId: 'att-1' } }}
        scope="bookmarked"
        onScopeChange={vi.fn()}
        steps={[]}
        index={0}
        current={null}
        answers={{}}
        summary={{ total: 0, answered: 0, conquered: 0, remaining: 0, accuracyPercent: 0 }}
        mediaUrls={{}}
        audio={null}
        onGoTo={vi.fn()}
        onSelect={vi.fn()}
        onCheck={vi.fn()}
        onReset={vi.fn()}
      />,
    )
    expect(screen.getByText('Không có câu nào cần luyện')).toBeInTheDocument()
    expect(empty.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(empty.container)
    empty.unmount()

    const loading = renderWithIntl(
      <ExamDrillView
        status="loading"
        online
        onRetry={vi.fn()}
        title="TOPIK I"
        toResult={{ to: '/exams/attempts/$attemptId/result', params: { attemptId: 'att-1' } }}
        scope="wrong"
        onScopeChange={vi.fn()}
        steps={[]}
        index={0}
        current={null}
        answers={{}}
        summary={{ total: 0, answered: 0, conquered: 0, remaining: 0, accuracyPercent: 0 }}
        mediaUrls={{}}
        audio={null}
        onGoTo={vi.fn()}
        onSelect={vi.fn()}
        onCheck={vi.fn()}
        onReset={vi.fn()}
      />,
    )
    expect(screen.getByRole('status')).toBeInTheDocument()
    assertScreenContracts(loading.container)
    loading.unmount()

    const errorView = renderWithIntl(
      <ExamDrillView
        status="error"
        online
        onRetry={vi.fn()}
        title="TOPIK I"
        toResult={{ to: '/exams/attempts/$attemptId/result', params: { attemptId: 'att-1' } }}
        scope="wrong"
        onScopeChange={vi.fn()}
        steps={[]}
        index={0}
        current={null}
        answers={{}}
        summary={{ total: 0, answered: 0, conquered: 0, remaining: 0, accuracyPercent: 0 }}
        mediaUrls={{}}
        audio={null}
        onGoTo={vi.fn()}
        onSelect={vi.fn()}
        onCheck={vi.fn()}
        onReset={vi.fn()}
      />,
    )
    expect(screen.getByText('Không tải được kết quả')).toBeInTheDocument()
    assertScreenContracts(errorView.container)
  })
})
