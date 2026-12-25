import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { QuestionStep } from '../domain/exam-model'

import { ExamReviewView, type ExamReviewViewProps } from './exam-review-view'

const step: QuestionStep = {
  group: { ref: 'g1', skill: 'reading', kind: 'none', body: '', media: null, audioStartMs: null, instruction: '', example: null, format: null, questions: [] },
  question: {
    ref: 'q41',
    number: 41,
    type: 'mcq',
    prompt: '이 사람은 왜 사진을 많이 찍었습니까?',
    points: 2,
    media: null,
    options: ['바다가 좋아서', '날씨가 좋아서'].map((body, index) => ({ position: index + 1, body, media: null })),
    stemBoxes: [],
    optionColumns: 1,
  },
}

function props(overrides: Partial<ExamReviewViewProps> = {}): ExamReviewViewProps {
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    title: 'TOPIK I kỳ 102',
    part: 'Đọc',
    trialScope: null,
    toResult: { to: '/exams/attempts/$attemptId/result', params: { attemptId: 'a1' } },
    filter: 'wrong',
    counts: { all: 70, wrong: 13, unanswered: 2, correct: 55, bookmarked: 2 },
    onFilterChange: vi.fn(),
    question: { step, answer: 1, right: 2, explanation: 'Câu thứ ba nói về thời tiết.', transcript: '', bookmarked: false, note: 'đọc vội' },
    position: 2,
    kept: 13,
    onMove: vi.fn(),
    cells: [{ number: 41, state: 'wrong', bookmarked: false }],
    current: 0,
    onJump: vi.fn(),
    onToggleBookmark: vi.fn(),
    onSaveNote: vi.fn().mockResolvedValue(undefined),
    markError: null,
    mediaUrls: {},
    audio: null,
    ...overrides,
  }
}

describe('ExamReviewView (S29, SCR-C-EXAM-REVIEW)', () => {
  it('shows the learner answer, the right one, the explanation and the note (ST-C-EXAM-REVIEW-LOADED)', async () => {
    const { container } = await renderWithRouter(<ExamReviewView {...props()} />)
    expect(await screen.findByRole('radio', { name: /바다가 좋아서.*Bạn chọn/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /날씨가 좋아서.*Đáp án đúng/ })).toBeInTheDocument()
    expect(screen.getByText('Câu thứ ba nói về thời tiết.')).toBeInTheDocument()
    expect(screen.getByText(/đọc vội/)).toBeInTheDocument()
    const header = container.querySelector('[data-part="xbar"]')
    expect(header).toHaveClass('dark', 'scheme-stage', 'bg-stage', 'bg-stage-exam')
    expect(header).not.toHaveClass('sticky')
    expect(container.querySelector('[data-filter-bar]')).toHaveClass('bg-background')
    expect(container.querySelector('[data-part="seg"]')).toHaveAttribute('data-variant', 'line')
    expect(container.querySelector('[data-part="att/panel"] [data-slot="section-surface"]')).toBeNull()
    expect(container.querySelector('[data-part="att/qsheet"]')?.parentElement).toHaveClass('bg-surface-raised')
    assertScreenContracts(container)
  })

  it('filters with counts and moves within the filter (ACT-C-EXAM-REVIEW-FILTER, -NEXT)', async () => {
    const onFilterChange = vi.fn()
    const onMove = vi.fn()
    await renderWithRouter(<ExamReviewView {...props({ onFilterChange, onMove })} />)
    await userEvent.click(await screen.findByRole('tab', { name: 'Đúng 55' }))
    expect(onFilterChange).toHaveBeenCalledWith('correct')
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }))
    expect(onMove).toHaveBeenCalledWith(1)
    expect(screen.getByRole('button', { name: 'Danh sách câu hỏi' })).toHaveTextContent('Câu thứ 3/13')
  })

  it('jumps from the graded palette, bookmarks and writes a note (ACT-C-EXAM-REVIEW-PALETTE, -BOOKMARK, -NOTE)', async () => {
    const onJump = vi.fn()
    const onToggleBookmark = vi.fn()
    await renderWithRouter(<ExamReviewView {...props({ onJump, onToggleBookmark })} />)
    await userEvent.click(await screen.findByRole('button', { name: 'Danh sách câu hỏi' }))
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Danh sách câu hỏi' })).getByRole('button', { name: 'Câu 41, sai' }))
    expect(onJump).toHaveBeenCalledWith(0)
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu' }))
    expect(onToggleBookmark).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Sửa ghi chú' }))
    expect(await screen.findByRole('dialog', { name: 'Ghi chú cho câu 41' })).toBeInTheDocument()
  })

  it('says a filter keeps nothing, loading skeleton, a failed mark and a failed read (ST-C-EXAM-REVIEW-FILTERED-EMPTY, -LOADING, -MARK-FAILED, -ERROR)', async () => {
    const first = await renderWithRouter(<ExamReviewView {...props({ question: null, kept: 0, position: -1 })} />)
    expect(await screen.findByText('Không có câu nào trong nhóm này.')).toBeInTheDocument()
    assertScreenContracts(first.container)
    first.unmount()
    const loadingView = await renderWithRouter(<ExamReviewView {...props({ status: 'loading' })} />)
    const loading = await screen.findByRole('status', { name: 'Đang tải…' })
    expect(loading).toHaveAttribute('aria-busy', 'true')
    expect(loadingView.container.firstElementChild).toHaveClass('bg-background')
    expect(loadingView.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(loadingView.container)
    loadingView.unmount()
    const second = await renderWithRouter(<ExamReviewView {...props({ markError: 'Không lưu được. Kiểm tra mạng rồi thử lại.' })} />)
    expect(await screen.findByText('Không lưu được. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
    assertScreenContracts(second.container)
    second.unmount()
    const errorView = await renderWithRouter(<ExamReviewView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Không tải được kết quả')).toBeInTheDocument()
    assertScreenContracts(errorView.container)
  })

  it('keeps the same audio element across groups that share one listening track', async () => {
    const audio = { mediaId: 'audio-all', src: 'https://media.example/topik-ii.mp3', startSeconds: undefined, rate: 1 }
    const step1: QuestionStep = { ...step, group: { ...step.group, ref: 'g1', skill: 'listening', kind: 'audio', media: { id: 'audio-all', kind: 'audio' } } }
    const step2: QuestionStep = { ...step, group: { ...step.group, ref: 'g2', skill: 'listening', kind: 'audio', media: { id: 'audio-all', kind: 'audio' } } }
    function Harness() {
      const [currentStep, setCurrentStep] = useState(step1)
      return <ExamReviewView {...props({ question: { ...props().question!, step: currentStep }, audio, onMove: () => setCurrentStep(step2) })} />
    }
    const view = await renderWithRouter(<Harness />)
    const before = view.container.querySelector<HTMLAudioElement>('[data-part="xbar"] audio')
    if (before === null) throw new Error('missing audio element in top bar')
    expect(before.parentElement).toHaveClass('bg-card')
    expect(view.container.querySelector('[data-part="att/qsheet"] audio')).toBeNull()
    fireEvent.loadedMetadata(before)
    before.currentTime = 42
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }))
    expect(view.container.querySelector<HTMLAudioElement>('[data-part="xbar"] audio')).toBe(before)
    expect(view.container.querySelector<HTMLAudioElement>('[data-part="xbar"] audio')?.currentTime).toBe(42)
  })

  it('starts at the part of the question when two groups share a recording but not a start time', async () => {
    const at = (startSeconds: number) => ({ mediaId: 'audio-all', src: 'https://media.example/topik-ii.mp3', startSeconds, rate: 1 })
    function Harness() {
      const [start, setStart] = useState(30)
      return <ExamReviewView {...props({ audio: at(start), onMove: () => setStart(600) })} />
    }
    const view = await renderWithRouter(<Harness />)
    const player = () => {
      const audio = view.container.querySelector<HTMLAudioElement>('[data-part="xbar"] audio')
      if (audio === null) throw new Error('missing audio element in top bar')
      return audio
    }
    fireEvent.loadedMetadata(player())
    expect(player().currentTime).toBe(30)
    await userEvent.click(screen.getByRole('button', { name: 'Câu sau' }))
    fireEvent.loadedMetadata(player())
    expect(player().currentTime).toBe(600)
  })

  it('uses flex-1 without viewport-height lock when contained inside AdminFrame, and keeps min-h-dvh lg:h-dvh by default', async () => {
    const standalone = await renderWithRouter(<ExamReviewView {...props()} />)
    const defaultRoot = standalone.container.querySelector('[data-launch-state="ready"]')
    expect(defaultRoot).toHaveClass('min-h-dvh', 'lg:h-dvh', 'lg:min-h-0')
    expect(defaultRoot).not.toHaveClass('flex-1')
    standalone.unmount()
    const embedded = await renderWithRouter(<ExamReviewView {...props({ contained: true })} />)
    const containedRoot = embedded.container.querySelector('[data-launch-state="ready"]')
    expect(containedRoot).toHaveClass('flex-1')
    expect(containedRoot).not.toHaveClass('min-h-dvh', 'lg:h-dvh')
  })
})
