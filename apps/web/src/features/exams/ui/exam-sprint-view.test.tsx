import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { sprintStepKey, summarizeMicroSprint, type MicroSprintStep, type SprintAnswer } from '../domain/micro-sprint'

import { ExamSprintView } from './exam-sprint-view'

const step: MicroSprintStep = {
  versionId: 'v1',
  examId: 'e1',
  examTitle: 'TOPIK I kỳ 102',
  step: {
    group: {
      ref: 'g1',
      skill: 'reading',
      kind: 'passage',
      instruction: 'Chọn đáp án đúng',
      body: '도서관에서 책을 읽습니다.',
      example: null,
      media: null,
      audioStartMs: null,
      format: null,
      questions: [],
    },
    question: {
      ref: 'q1',
      number: 1,
      type: 'mcq',
      prompt: 'Chọn từ phù hợp',
      points: 2,
      media: null,
      options: [
        { position: 1, body: '도서관', media: null },
        { position: 2, body: '병원', media: null },
      ],
      stemBoxes: [],
      optionColumns: 1,
    },
  },
  rightAnswer: 1,
  explanation: 'Đáp án A là thư viện.',
  transcript: '',
  mistakeId: 'm1',
  reason: 'due_mistake',
}

describe('ExamSprintView (SCR-C-EXAM-SPRINT, WBS-EXM-P2-06)', () => {
  it('shows SRS vault box-up feedback after checking and only reveals completion card after clicking finish', async () => {
    const key = sprintStepKey(step)
    const checkedAnswers: Record<string, SprintAnswer> = {
      [key]: { value: 1, checked: true, correct: true },
    }
    const onReload = vi.fn()

    const { container } = await renderWithRouter(
      <ExamSprintView
        status="ready"
        online
        onRetry={vi.fn()}
        skill={null}
        onSkillChange={vi.fn()}
        steps={[step]}
        index={0}
        current={step}
        answers={checkedAnswers}
        summary={summarizeMicroSprint([step], checkedAnswers)}
        mistakeBoxes={{ m1: 2 }}
        mediaUrls={{}}
        audio={{ mediaId: 'a1', src: 'https://media.example/sprint.mp3', startSeconds: 0, rate: 1 }}
        onGoTo={vi.fn()}
        onSelect={vi.fn()}
        onCheck={vi.fn()}
        onReload={onReload}
      />,
    )

    expect(await screen.findByText('Câu từ Sổ lỗi · Lên Hộp 2!')).toBeInTheDocument()
    expect(container.querySelector('[data-filter-bar]')).toHaveClass('bg-background')
    expect(container.querySelector('[data-filter-bar] [data-slot="tabs-list"]')).toHaveAttribute('data-variant', 'line')
    expect(screen.getByText('Đáp án A là thư viện.')).toBeInTheDocument()
    expect(screen.queryByText('Hoàn thành lượt luyện nhanh!')).toBeNull()
    assertScreenContracts(container)

    fireEvent.click(screen.getByRole('button', { name: 'Xem tổng kết' }))
    expect(await screen.findByText('Hoàn thành lượt luyện nhanh!')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="action-group"]')).toHaveClass('justify-center')
    expect(screen.getByText('Bạn làm đúng 1/1 câu (100%).')).toBeInTheDocument()
    assertScreenContracts(container)

    fireEvent.click(screen.getByRole('button', { name: 'Luyện thêm một lượt' }))
    expect(onReload).toHaveBeenCalled()
  })

  it('shows encouraging empty state when no downloaded questions are available', async () => {
    const emptyView = await renderWithRouter(
      <ExamSprintView
        status="empty"
        online
        onRetry={vi.fn()}
        skill={null}
        onSkillChange={vi.fn()}
        steps={[]}
        index={0}
        current={null}
        answers={{}}
        summary={summarizeMicroSprint([], {})}
        mediaUrls={{}}
        audio={null}
        onGoTo={vi.fn()}
        onSelect={vi.fn()}
        onCheck={vi.fn()}
        onReload={vi.fn()}
      />,
    )

    expect(await screen.findByText('Chưa có câu hỏi ngoại tuyến để luyện nhanh')).toBeInTheDocument()
    expect(emptyView.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(emptyView.container)
    emptyView.unmount()

    const loadingView = await renderWithRouter(
      <ExamSprintView
        status="loading"
        online
        onRetry={vi.fn()}
        skill={null}
        onSkillChange={vi.fn()}
        steps={[]}
        index={0}
        current={null}
        answers={{}}
        summary={summarizeMicroSprint([], {})}
        mediaUrls={{}}
        audio={null}
        onGoTo={vi.fn()}
        onSelect={vi.fn()}
        onCheck={vi.fn()}
        onReload={vi.fn()}
      />,
    )
    assertScreenContracts(loadingView.container)
    loadingView.unmount()

    const errorView = await renderWithRouter(
      <ExamSprintView
        status="error"
        online={false}
        onRetry={vi.fn()}
        skill={null}
        onSkillChange={vi.fn()}
        steps={[]}
        index={0}
        current={null}
        answers={{}}
        summary={summarizeMicroSprint([], {})}
        mediaUrls={{}}
        audio={null}
        onGoTo={vi.fn()}
        onSelect={vi.fn()}
        onCheck={vi.fn()}
        onReload={vi.fn()}
      />,
    )
    assertScreenContracts(errorView.container)
  })
})
