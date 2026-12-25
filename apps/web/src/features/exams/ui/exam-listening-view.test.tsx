import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { buildDictationExercise, gradeDictationInput, splitTranscriptLines } from '../domain/listening-intensive'

import { ExamListeningView, type ExamListeningViewProps } from './exam-listening-view'

const TRANSCRIPT = '남자: 오늘 도서관에 가요?\n여자: 네, 한국어 책을 빌리러 가요.'

function props(overrides: Partial<ExamListeningViewProps> = {}): ExamListeningViewProps {
  const lines = splitTranscriptLines(TRANSCRIPT)
  const exercise = buildDictationExercise(lines, 'easy')
  return {
    status: 'ready',
    online: true,
    onRetry: vi.fn(),
    clips: [{ id: 'c1', title: 'TOPIK I · Câu 1–2' }],
    selectedClipId: 'c1',
    onSelectClip: vi.fn(),
    audio: null,
    mode: 'dictation',
    onModeChange: vi.fn(),
    difficulty: 'easy',
    onDifficultyChange: vi.fn(),
    lines,
    exercise,
    answers: {},
    onAnswerChange: vi.fn(),
    grade: null,
    onCheck: vi.fn(),
    onReset: vi.fn(),
    shadowCounts: {},
    onMarkShadowed: vi.fn(),
    ...overrides,
  }
}

describe('ExamListeningView (SCR-C-EXAM-LISTENING-LAB)', () => {
  it('renders dictation blanks and shows green/red feedback after grading', async () => {
    const base = props()
    const firstBlank = base.exercise[0]!.tokens.find((token) => token.kind === 'blank')!
    const answers = firstBlank.kind === 'blank' ? { [firstBlank.id]: firstBlank.answer } : {}
    const grade = gradeDictationInput(base.exercise, answers)

    const { container } = await renderWithRouter(
      <ExamListeningView
        {...base}
        audio={{ mediaId: 'm1', src: 'https://media.example/clip.mp3', startSeconds: 0, rate: 1 }}
        answers={answers}
        grade={grade}
      />,
    )
    expect(await screen.findByText('Phòng luyện nghe sâu')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
    const blanks = screen.getAllByRole('textbox')
    expect(blanks.length).toBeGreaterThanOrEqual(1)
    expect(blanks[0]).toHaveAttribute('data-size', 'inline')
    expect(blanks[0]?.closest('label')).toHaveClass('min-h-11')
    expect(container.querySelector('[data-slot="section-surface"] .bg-surface-tint')).toBeNull()
    assertScreenContracts(container)
  })

  it('renders shadowing cards with blur/reveal toggle and shadowed counter', async () => {
    const onMarkShadowed = vi.fn()
    const { container, unmount } = await renderWithRouter(
      <ExamListeningView {...props({ mode: 'shadowing', onMarkShadowed, shadowCounts: { 0: 2 } })} />,
    )

    expect(await screen.findByText('Đã nhại 2 lần')).toBeInTheDocument()
    const revealButtons = screen.getAllByRole('button', { name: 'Hiện chữ' })
    fireEvent.click(revealButtons[0]!)
    expect(screen.getByRole('button', { name: 'Che chữ' })).toBeInTheDocument()

    const shadowButtons = screen.getAllByRole('button', { name: 'Đã nhại xong' })
    fireEvent.click(shadowButtons[0]!)
    expect(onMarkShadowed).toHaveBeenCalledWith(0)
    assertScreenContracts(container)
    unmount()

    const emptyView = await renderWithRouter(<ExamListeningView {...props({ status: 'empty', clips: [] })} />)
    expect(emptyView.container.querySelector('[data-slot="section-surface"]')).toBeNull()
    assertScreenContracts(emptyView.container)
    emptyView.unmount()

    const loadingView = await renderWithRouter(<ExamListeningView {...props({ status: 'loading' })} />)
    assertScreenContracts(loadingView.container)
    loadingView.unmount()

    const errorView = await renderWithRouter(<ExamListeningView {...props({ status: 'error', online: false })} />)
    assertScreenContracts(errorView.container)
  })
})
