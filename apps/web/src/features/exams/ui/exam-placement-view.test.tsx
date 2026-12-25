import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { buildPlacementReport, type PlacementItem } from '../domain/adaptive-placement'
import type { ExamSkillGraph } from '../domain/skill-graph'

import { ExamPlacementView, type ExamPlacementViewProps } from './exam-placement-view'

const ITEM: PlacementItem = {
  ref: 'q1',
  versionId: 'v1',
  skill: 'reading',
  difficulty: 50,
  step: {
    group: { ref: 'g1', skill: 'reading', kind: 'passage', instruction: 'Chọn đáp án đúng.', body: '한국어 공부', example: null, media: null, audioStartMs: null, format: null, questions: [] },
    question: {
      ref: 'q1',
      number: 1,
      type: 'mcq',
      prompt: 'Câu 1',
      points: 2,
      media: null,
      stemBoxes: [],
      optionColumns: 1,
      options: [
        { position: 1, body: 'A', media: null },
        { position: 2, body: 'B', media: null },
      ],
    },
  },
  rightAnswer: 0,
  explanation: 'Vì A đúng.',
  transcript: '',
  groupInstruction: 'Chọn đáp án đúng.',
}

const GRAPH: ExamSkillGraph = {
  axes: [
    { id: 'listening', value: 60, hasData: true, sampleSize: 4 },
    { id: 'reading', value: 80, hasData: true, sampleSize: 4 },
    { id: 'accuracy', value: 70, hasData: true, sampleSize: 8 },
    { id: 'pacing', value: 70, hasData: true, sampleSize: 8 },
    { id: 'mastery', value: 50, hasData: true, sampleSize: 2 },
  ],
  overall: 66,
  strongest: 'reading',
  weakest: 'mastery',
}

function props(overrides: Partial<ExamPlacementViewProps> = {}): ExamPlacementViewProps {
  return {
    status: 'running',
    online: true,
    onRetry: vi.fn(),
    poolSize: 12,
    answeredCount: 0,
    current: ITEM,
    answer: { value: null, checked: false, correct: null },
    report: null,
    skillGraph: GRAPH,
    mediaUrls: {},
    audio: null,
    onSelect: vi.fn(),
    onCheck: vi.fn(() => true),
    onNext: vi.fn(),
    onFinish: vi.fn(),
    onRestart: vi.fn(),
    ...overrides,
  }
}

describe('ExamPlacementView (SCR-C-EXAM-PLACEMENT)', () => {
  it('shows intro first and transitions into the adaptive runner when started', async () => {
    const { container } = await renderWithRouter(<ExamPlacementView {...props({ audio: { mediaId: 'a1', src: 'https://media.example/p.mp3', startSeconds: 0, rate: 1 } })} />)
    expect(await screen.findByText('Đo trình độ nhanh')).toBeInTheDocument()
    expect(container.querySelector('[data-slot="action-group"]')).toHaveClass('justify-center')
    assertScreenContracts(container)
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu đo trình độ' }))
    expect(await screen.findByText('Câu 1')).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('renders placement result with ExamSkillRadar and 7-day study path links', async () => {
    const report = buildPlacementReport(
      [
        { ref: 'q1', versionId: 'v1', skill: 'listening', difficulty: 45, correct: false },
        { ref: 'q2', versionId: 'v1', skill: 'reading', difficulty: 55, correct: true },
      ],
      { maxScore: 200, levelBands: [{ level: 1, minTotal: 80 }, { level: 2, minTotal: 140 }] },
    )
    const { container, unmount } = await renderWithRouter(<ExamPlacementView {...props({ status: 'complete', answeredCount: 2, current: null, report })} />)
    expect(await screen.findByText('Kết quả đo trình độ của bạn')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Biểu đồ 5 kỹ năng' })).toBeInTheDocument()
    expect(screen.getByText('Lộ trình cá nhân hoá 7 ngày')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /Luyện nhanh/ }).length).toBeGreaterThan(0)
    assertScreenContracts(container)
    unmount()

    const emptyView = await renderWithRouter(<ExamPlacementView {...props({ status: 'empty', current: null })} />)
    expect(emptyView.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(emptyView.container)
    emptyView.unmount()

    const loadingView = await renderWithRouter(<ExamPlacementView {...props({ status: 'loading' })} />)
    assertScreenContracts(loadingView.container)
    loadingView.unmount()

    const errorView = await renderWithRouter(<ExamPlacementView {...props({ status: 'error', online: false })} />)
    assertScreenContracts(errorView.container)
  })
})
