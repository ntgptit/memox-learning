import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { WritingPrompt } from '../data/exam-writing'
import { layoutWongoji } from '../domain/wongoji'
import { evaluateWritingRubricLocal } from '../domain/writing-rubric'

import { ExamWritingView, type ExamWritingViewProps } from './exam-writing-view'

const PROMPT: WritingPrompt = {
  id: 'p1',
  formatId: 'f2',
  taskNumber: 54,
  title: 'Câu 54: Ý nghĩa của việc đọc sách',
  prompt: '현대 사회에서 독서의 중요성에 대해 쓰십시오.',
  chartData: null,
  minChars: 600,
  maxChars: 700,
  sampleBand5: 'Band 5 sample essay.',
  sampleBand6: 'Band 6 sample essay.',
  createdAt: '2026-12-01T00:00:00Z',
}

function props(overrides: Partial<ExamWritingViewProps> = {}): ExamWritingViewProps {
  const body = '독서는 중요하다.'
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    prompts: [PROMPT],
    prompt: PROMPT,
    onSelectPrompt: vi.fn(),
    submissions: [],
    current: null,
    body,
    onBodyChange: vi.fn(),
    sheet: layoutWongoji(body, PROMPT),
    localRubric: evaluateWritingRubricLocal(body, PROMPT),
    editable: true,
    action: 'idle',
    failed: false,
    overBy: 0,
    aiFeedback: null,
    displayedRubric: null,
    onSaveDraft: vi.fn(),
    onSubmit: vi.fn(),
    onRequestAiFeedback: vi.fn(),
    onStartNew: vi.fn(),
    ...overrides,
  }
}

describe('ExamWritingView (SCR-C-EXAM-WRITING)', () => {
  it('switches between free typing and Wongoji grid and runs offline rubric check', async () => {
    const { container } = await renderWithRouter(<ExamWritingView {...props()} />)
    expect(await screen.findByRole('heading', { name: 'Câu 54: Ý nghĩa của việc đọc sách' })).toBeInTheDocument()
    expect(container.querySelector('[data-filter-bar]')).toHaveClass('bg-background')
    expect(container.querySelector('[data-filter-bar] [data-slot="tabs-list"]')).toHaveAttribute('data-variant', 'line')
    assertScreenContracts(container)

    fireEvent.click(screen.getByRole('tab', { name: 'Lưới 원고지' }))
    expect(screen.getByRole('region', { name: 'Lưới giấy viết nguyên cảo 20 ô mỗi dòng' })).toBeInTheDocument()
    assertScreenContracts(container)

    fireEvent.click(screen.getByRole('button', { name: 'Chấm nhanh offline' }))
    expect(screen.getByText('Bảng đánh giá 4 tiêu chí')).toBeInTheDocument()
    assertScreenContracts(container)
  })

  it('says a writing is too long in place of a network error and holds both save buttons', async () => {
    await renderWithRouter(<ExamWritingView {...props({ overBy: 12 })} />)
    expect(await screen.findByText(/Bài dài hơn mức lưu được 12 ký tự/)).toBeInTheDocument()
    expect(screen.queryByText(/Kiểm tra mạng/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Nộp bài' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Lưu nháp' })).toBeDisabled()
  })

  it('renders source chart data when prompt includes chartData and locks textarea when not editable', async () => {
    const chartPrompt: WritingPrompt = {
      ...PROMPT,
      id: 'p53',
      taskNumber: 53,
      title: 'Câu 53: Thói quen đọc sách',
      chartData: { title: 'Tỉ lệ đọc sách theo năm', unit: '%', '2020': 42, '2024': 68 },
    }
    const { container, unmount } = await renderWithRouter(<ExamWritingView {...props({ prompts: [chartPrompt], prompt: chartPrompt, editable: false })} />)
    expect(await screen.findByRole('region', { name: 'Tỉ lệ đọc sách theo năm' })).toBeInTheDocument()
    expect(screen.getByText('2020')).toBeInTheDocument()
    expect(screen.getByText('68%')).toBeInTheDocument()
    expect(screen.getByLabelText('Gõ tự do')).toBeDisabled()
    assertScreenContracts(container)
    unmount()

    const emptyView = await renderWithRouter(<ExamWritingView {...props({ prompts: [], prompt: null })} />)
    expect(emptyView.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(emptyView.container)
    emptyView.unmount()

    const loadingView = await renderWithRouter(<ExamWritingView {...props({ status: 'loading' })} />)
    assertScreenContracts(loadingView.container)
    loadingView.unmount()

    const errorView = await renderWithRouter(<ExamWritingView {...props({ status: 'error', online: false })} />)
    assertScreenContracts(errorView.container)
  })

  it('does not render AI rubric when displayedRubric is null even if current.aiRubric is from another locale, and locks Start New while submitting', async () => {
    const submissionWithForeignRubric = {
      id: 'sub-1',
      promptId: PROMPT.id,
      assignmentId: null,
      body: '독서는 중요하다.',
      charCount: 8,
      status: 'submitted' as const,
      aiRubric: {
        source: 'ai' as const,
        locale: 'en' as const,
        overallPercent: 85,
        criteria: { taskFulfillment: 85, coherence: 85, vocabularyGrammar: 85, mechanics: 85 },
        comments: ['English-only AI comment'],
      },
      teacherId: null,
      teacherScore: null,
      teacherFeedback: null,
      submittedAt: '2026-12-16T00:00:00Z',
      gradedAt: null,
      updatedAt: '2026-12-16T00:00:00Z',
    }
    await renderWithRouter(
      <ExamWritingView
        {...props({
          current: submissionWithForeignRubric,
          displayedRubric: null,
          editable: false,
          action: 'submitting',
        })}
      />,
    )
    expect(await screen.findByText('Bảng đánh giá 4 tiêu chí')).toBeInTheDocument()
    expect(screen.queryByText('English-only AI comment')).toBeNull()
    expect(screen.queryByText('Chấm bằng AI')).toBeNull()
    expect(screen.getByRole('button', { name: 'Viết bài mới' })).toBeDisabled()
  })
})
