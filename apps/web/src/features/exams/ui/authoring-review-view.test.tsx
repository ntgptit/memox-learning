import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { QuestionStep } from '../domain/exam-model'

import { useCheckLines } from './use-check-lines'
import { AuthoringReviewView, type AuthoringReviewViewProps } from './authoring-review-view'

const step: QuestionStep = {
  group: { ref: 'g1', skill: 'reading', kind: 'none', body: '', media: null, audioStartMs: null, instruction: '[41~42] 다음을 읽고 물음에 답하십시오.', example: null, format: null, questions: [] },
  question: { ref: 'q1', number: 41, type: 'mcq', prompt: '질문', points: 2, media: null, options: ['가', '나'].map((body, index) => ({ position: index + 1, body, media: null })), stemBoxes: [], optionColumns: 1 },
}

function props(overrides: Partial<AuthoringReviewViewProps> = {}): AuthoringReviewViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    title: 'Đề luyện tập 05',
    back: { to: '/teach/exams/$examId', params: { examId: 'e1' } },
    lead: 'Đề luyện tập 05 · 40 câu.',
    versions: [{ id: null, label: 'Bản đang soạn' }, { id: 'v1', label: 'Bản 1' }],
    version: null,
    onVersionChange: vi.fn(),
    versionBanner: null,
    step,
    right: 2,
    explanation: 'Câu thứ ba nói về thời tiết.',
    index: 0,
    numbers: Array.from({ length: 40 }, (_, index) => 41 + index),
    total: 40,
    onMove: vi.fn(),
    mediaUrls: {},
    mediaFailed: false,
    checks: [{ key: 'answer_missing', text: 'Câu 52, 66: chưa có đáp án' }],
    ready: false,
    ...overrides,
  }
}

describe('AuthoringReviewView (S51, SCR-C-TEACH-EXAM-REVIEW)', () => {
  it('shows the question with its answer and explanation, and the check (ST-C-TEACH-EXAM-REVIEW-LOADED)', async () => {
    const { container } = await renderWithRouter(<AuthoringReviewView {...props()} />)
    expect(await screen.findByRole('radio', { name: /나.*Đáp án đúng/ })).toBeInTheDocument()
    assertScreenContracts(container)
    expect(screen.getByText('Câu thứ ba nói về thời tiết.')).toBeInTheDocument()
    expect(screen.getByText('Câu 52, 66: chưa có đáp án')).toBeInTheDocument()
    const levels = screen.getAllByRole('heading').map((heading) => heading.tagName)
    expect(levels).toEqual(['H1', 'H2', 'H3', 'H2'])
  })

  it('names options even when a draft has no text or image yet', async () => {
    const blank = { ...step.question, options: step.question.options.map((option) => ({ ...option, body: '' })) }
    await renderWithRouter(<AuthoringReviewView {...props({ step: { ...step, question: blank }, right: null })} />)
    expect(await screen.findByRole('radio', { name: 'Lựa chọn 1' })).toBeInTheDocument()
  })

  it('shows a successful check instead of a warning for a complete exam', async () => {
    await renderWithRouter(<AuthoringReviewView {...props({ ready: true, checks: [] })} />)
    expect(await screen.findByRole('heading', { name: 'Đã kiểm tra' })).toBeInTheDocument()
    expect(screen.queryByText('Cần xem lại')).toBeNull()
    expect(screen.getByText('Đủ câu và đáp án theo khung đề.')).toBeVisible()
  })

  it('links grouped issues to each passage and prefers the current faulty question', async () => {
    function Fixture() {
      const checks = useCheckLines([
        { code: 'passage_missing', position: 1 },
        { code: 'passage_missing', position: 2 },
        { code: 'answer_missing', number: 41, position: 1 },
        { code: 'answer_missing', number: 44, position: 2 },
        { code: 'option_missing', number: 41, position: 1 },
        { code: 'option_missing', number: 42, position: 1 },
        { code: 'option_missing', number: 44, position: 2 },
      ], [{ position: 1, label: 'Câu 41–42' }, { position: 2, label: 'Câu 43–44' }], 44)
      return <AuthoringReviewView {...props({ checks })} />
    }
    await renderWithRouter(<Fixture />)
    expect(await screen.findByText('Thiếu bài đọc')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Câu 43–44' })).toHaveAttribute('href', '/teach/exams/e1#edit-group-2')
    expect(screen.getByRole('link', { name: 'Câu 41–42, 44: lựa chọn còn trống' })).toHaveAttribute('href', '/teach/exams/e1#edit-question-44')
    expect(screen.getByRole('link', { name: /Câu 41, 44/ })).toHaveAttribute('href', '/teach/exams/e1#edit-question-44')
  })

  it('jumps by question number even when the section starts above one', async () => {
    const onMove = vi.fn()
    await renderWithRouter(<AuthoringReviewView {...props({ onMove })} />)
    await userEvent.click(await screen.findByRole('button', { name: /Chọn câu/ }))
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Câu 50' }))
    expect(onMove).toHaveBeenCalledWith(9)
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('moves between questions, switches version and goes back to writing (ACT-C-TEACH-EXAM-REVIEW-VERSION, -BACK, ST-C-TEACH-EXAM-REVIEW-VERSION)', async () => {
    const onMove = vi.fn()
    const onVersionChange = vi.fn()
    await renderWithRouter(<AuthoringReviewView {...props({ onMove, onVersionChange, versionBanner: 'Bạn đang xem bản 1 đã xuất bản.' })} />)
    await userEvent.click(await screen.findByRole('button', { name: /Câu sau/ }))
    expect(onMove).toHaveBeenCalledWith(1)
    await userEvent.click(screen.getByRole('button', { name: 'Bản 1' }))
    expect(onVersionChange).toHaveBeenCalledWith('v1')
    expect(screen.getByText('Bạn đang xem bản 1 đã xuất bản.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Quay lại soạn' })).toHaveAttribute('href', '/teach/exams/e1')
  })

  it('shows the empty, not found, error and media failed states (ST-C-TEACH-EXAM-REVIEW-NOT-FOUND, -ERROR, -MEDIA-FAILED)', async () => {
    const first = await renderWithRouter(<AuthoringReviewView {...props({ step: null, mediaFailed: true })} />)
    expect(await screen.findByText('Đề chưa có câu hỏi nào.')).toBeInTheDocument()
    expect(screen.getByText('Không tải được tệp của đề. Kiểm tra mạng.')).toBeInTheDocument()
    first.unmount()
    const second = await renderWithRouter(<AuthoringReviewView {...props({ status: 'notFound' })} />)
    expect(await screen.findByText('Không tìm thấy đề này')).toBeInTheDocument()
    second.unmount()
    await renderWithRouter(<AuthoringReviewView {...props({ status: 'error' })} />)
    expect(await screen.findByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })
})
