import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { ExamGroup, QuestionStep } from '../domain/exam-model'

import { AttemptClockChip } from './exam-attempt-bars'
import { ExamAttemptView, type ExamAttemptViewProps } from './exam-attempt-view'

const group: ExamGroup = {
  ref: 'g1',
  skill: 'reading',
  kind: 'passage',
  body: '저는 지난주에 친구와 같이 부산에 갔습니다.',
  media: null,
  audioStartMs: null,
  instruction: '[41~42] 다음을 읽고 물음에 답하십시오.',
  example: null,
  format: null,
  questions: [],
}
const step: QuestionStep = {
  group,
  question: {
    ref: 'q41',
    number: 41,
    type: 'mcq',
    prompt: '이 사람은 왜 사진을 많이 찍었습니까?',
    points: 2,
    media: null,
    options: ['바다가 좋아서', '날씨가 좋아서', '친구가 좋아서', '생선이 맛있어서'].map((body, index) => ({ position: index + 1, body, media: null })),
    stemBoxes: [],
    optionColumns: 1,
  },
}

function props(overrides: Partial<ExamAttemptViewProps> = {}): ExamAttemptViewProps {
  return {
    status: 'ready',
    online: true,
    trialScope: null,
    mode: 'mock',
    interaction: 'save',
    confirm: null,
    onConfirmChange: vi.fn(),
    top: { title: 'TOPIK I kỳ 102', part: 'Đọc', clock: <AttemptClockChip text="38:20" label="Thời gian còn lại" urgency="normal" />, submitting: false },
    menu: { audio: null, autoAdvance: null },
    question: { step, answer: null, checked: false, isCorrect: null, revealed: null, bookmarked: false, note: '' },
    index: 0,
    total: 2,
    cells: [
      { number: 41, state: 'empty', bookmarked: false },
      { number: 42, state: 'answered', bookmarked: true },
    ],
    paletteHeading: 'Danh sách câu hỏi',
    summary: 'Đã trả lời 1/2 câu',
    onGoTo: vi.fn(),
    onAnswer: vi.fn(),
    onToggleBookmark: vi.fn(),
    onSaveNote: vi.fn().mockResolvedValue(undefined),
    onCheck: vi.fn(),
    checking: false,
    checkError: null,
    save: { status: 'saved' },
    warning: null,
    mediaUrls: {},
    audio: null,
    unanswered: 1,
    onSubmitConfirmed: vi.fn(),
    submitError: null,
    onExitConfirmed: vi.fn(),
    ...overrides,
  }
}

describe('ExamAttemptView (S27, SCR-C-EXAM-ATTEMPT)', () => {
  it('shows the question with its lead-in and passage, the clock and the saved state (ST-C-EXAM-ATTEMPT-ANSWERING, -SAVED)', () => {
    const { container } = renderWithIntl(<ExamAttemptView {...props()} />)
    expect(screen.getByText((_, element) => element?.getAttribute('lang') === 'ko' && element.textContent === '[41~42] 다음을 읽고 물음에 답하십시오.')).toBeInTheDocument()
    expect(screen.getByText('[41~42]')).toHaveClass('whitespace-nowrap')
    expect(screen.getByRole('timer', { name: 'Thời gian còn lại' })).toHaveTextContent('38:20')
    expect(screen.getAllByText('Đã lưu').length).toBeGreaterThan(0)
    assertScreenContracts(container)
  })

  it('lays a shared passage on its own paper pane beside the question, once, and lists the shortcuts in the rail (ST-C-EXAM-ATTEMPT-ANSWERING)', () => {
    renderWithIntl(<ExamAttemptView {...props()} />)
    const context = screen.getByRole('region', { name: 'Bài đọc' })
    expect(within(context).getByText('저는 지난주에 친구와 같이 부산에 갔습니다.')).toBeInTheDocument()
    expect(within(context).getByText('저는 지난주에 친구와 같이 부산에 갔습니다.').closest('[aria-label="Bài đọc"]')).not.toHaveClass('border')
    expect(screen.getAllByText('저는 지난주에 친구와 같이 부산에 갔습니다.')).toHaveLength(1)
    const keys = screen.getByRole('region', { name: 'Phím tắt' })
    expect(screen.getByRole('region', { name: 'Câu 41' })).toBeInTheDocument()
    expect(within(keys).getAllByRole('definition').map((item) => item.textContent)).toEqual(['Chọn đáp án', 'Chuyển câu', 'Đánh dấu'])
    expect(within(keys).getByText('4')).toBeInTheDocument()
    expect(within(keys).getByText('F')).toBeInTheDocument()
  })

  it('counts the footer position by place in the attempt, not by the printed question number', () => {
    renderWithIntl(<ExamAttemptView {...props()} />)
    expect(screen.getAllByText('Câu 1/2').length).toBeGreaterThan(0)
    expect(screen.queryByText('Câu 41/2')).not.toBeInTheDocument()
  })

  it('omits the paper pane when a picture-only group has no resolved media url yet', () => {
    const pictureOnly: QuestionStep = { ...step, group: { ...group, kind: 'none', body: '', media: { id: 'm1', kind: 'image' } } }
    const base = props({ question: { step: pictureOnly, answer: null, checked: false, isCorrect: null, revealed: null, bookmarked: false, note: '' } })
    const view = renderWithIntl(<ExamAttemptView {...base} mediaUrls={{}} />)
    expect(screen.queryByRole('region', { name: 'Bài đọc' })).not.toBeInTheDocument()
    view.rerender(<ExamAttemptView {...base} mediaUrls={{ m1: 'https://example.test/pic.png' }} />)
    expect(within(screen.getByRole('region', { name: 'Bài đọc' })).getByRole('img')).toHaveAttribute('src', 'https://example.test/pic.png')
  })

  it('resets question scroll on question change and context scroll only on group change', () => {
    const view = renderWithIntl(<ExamAttemptView {...props()} />)
    const contextPane = view.container.querySelector<HTMLElement>('[data-part="att/context"]')!
    const questionPane = view.container.querySelector<HTMLElement>('[data-part="att/question"]')!
    contextPane.scrollTop = 180
    questionPane.scrollTop = 240
    const nextInSameGroup: QuestionStep = { ...step, question: { ...step.question, ref: 'q42', number: 42 } }
    view.rerender(<ExamAttemptView {...props({ index: 1, question: { ...props().question!, step: nextInSameGroup } })} />)
    expect(questionPane.scrollTop).toBe(0)
    expect(contextPane.scrollTop).toBe(180)
    const nextGroup: QuestionStep = { group: { ...group, ref: 'g2' }, question: { ...step.question, ref: 'q43', number: 43 } }
    view.rerender(<ExamAttemptView {...props({ index: 2, question: { ...props().question!, step: nextGroup } })} />)
    expect(contextPane.scrollTop).toBe(0)
  })

  it('starts a new group at the top of the page, and the next question of the same passage at the question', () => {
    const toTop = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const intoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined)
    const view = renderWithIntl(<ExamAttemptView {...props()} />)
    const show = (next: QuestionStep, index: number) => view.rerender(<ExamAttemptView {...props({ index, question: { ...props().question!, step: next } })} />)
    expect(toTop).not.toHaveBeenCalled()
    show({ ...step, question: { ...step.question, ref: 'q42', number: 42 } }, 1)
    expect(toTop).not.toHaveBeenCalled()
    expect(intoView.mock.contexts).toEqual([view.container.querySelector('[data-part="att/question"]')])
    show({ group: { ...group, ref: 'g2' }, question: { ...step.question, ref: 'q43', number: 43 } }, 2)
    expect(toTop).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' })
    expect(intoView).toHaveBeenCalledOnce()
    vi.restoreAllMocks()
  })

  it('scrolls to the current question of a pair shown together, and keeps the menu on the first one', async () => {
    const toTop = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const intoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined)
    const onAnswer = vi.fn()
    const base = props().question!
    const pair = [
      { ...base, answer: 1 },
      { ...base, step: { ...step, question: { ...step.question, ref: 'q42', number: 42 } } },
    ]
    const view = renderWithIntl(<ExamAttemptView {...props({ onAnswer, questions: pair, question: pair[0] })} />)
    view.rerender(<ExamAttemptView {...props({ onAnswer, questions: pair, question: pair[1], index: 1 })} />)
    expect(intoView.mock.contexts).toEqual([screen.getByRole('region', { name: 'Câu 42' })])
    expect(toTop).not.toHaveBeenCalled()
    vi.restoreAllMocks()
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá lựa chọn' }))
    expect(onAnswer).toHaveBeenCalledWith(null, 'q41')
  })

  it('keeps a question with nothing shared in the middle column, with no passage pane', () => {
    const lone: QuestionStep = { ...step, group: { ...group, kind: 'none', body: '' } }
    renderWithIntl(<ExamAttemptView {...props({ question: { step: lone, answer: null, checked: false, isCorrect: null, revealed: null, bookmarked: false, note: '' } })} />)
    expect(screen.queryByRole('region', { name: 'Bài đọc' })).not.toBeInTheDocument()
    expect(screen.getByText((_, element) => element?.getAttribute('lang') === 'ko' && element.textContent === '[41~42] 다음을 읽고 물음에 답하십시오.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /날씨가 좋아서/ })).toBeInTheDocument()
  })

  it('answers with a radio (ACT-C-EXAM-ATTEMPT-ANSWER) and moves on (ACT-C-EXAM-ATTEMPT-NEXT)', async () => {
    const onAnswer = vi.fn()
    const onGoTo = vi.fn()
    renderWithIntl(<ExamAttemptView {...props({ onAnswer, onGoTo })} />)
    await userEvent.click(screen.getByRole('radio', { name: /날씨가 좋아서/ }))
    expect(onAnswer).toHaveBeenCalledWith(2)
    await userEvent.click(screen.getByRole('button', { name: 'Câu tiếp' }))
    expect(onGoTo).toHaveBeenCalledWith(1)
  })

  it('jumps from the palette sheet (ACT-C-EXAM-ATTEMPT-PALETTE, ACT-C-EXAM-PALETTE-JUMP, ST-C-EXAM-PALETTE-OPEN)', async () => {
    const onGoTo = vi.fn()
    renderWithIntl(<ExamAttemptView {...props({ onGoTo })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Danh sách câu hỏi' }))
    const sheet = await screen.findByRole('dialog', { name: 'Danh sách câu hỏi' })
    await userEvent.click(within(sheet).getByRole('button', { name: 'Câu 42, đã trả lời, đã đánh dấu' }))
    expect(onGoTo).toHaveBeenCalledWith(1)
  })

  it('bookmarks, writes a note and clears an answer (ACT-C-EXAM-ATTEMPT-BOOKMARK, -NOTE, -CLEAR-ANSWER, ACT-C-EXAM-NOTE-SAVE)', async () => {
    const onToggleBookmark = vi.fn()
    const onSaveNote = vi.fn().mockResolvedValue(undefined)
    const onAnswer = vi.fn()
    renderWithIntl(<ExamAttemptView {...props({ onToggleBookmark, onSaveNote, onAnswer, question: { ...props().question!, answer: 2 } })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Đánh dấu' }))
    expect(onToggleBookmark).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Thêm ghi chú' }))
    const dialog = await screen.findByRole('dialog', { name: 'Ghi chú cho câu 41' })
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Ghi chú' }), 'đọc vội')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(onSaveNote).toHaveBeenCalledWith('đọc vội')
    await userEvent.click(screen.getByRole('button', { name: 'Thao tác' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Xoá lựa chọn' }))
    expect(onAnswer).toHaveBeenCalledWith(null)
  })

  it('asks before submitting with the unanswered count, and before leaving (ACT-C-EXAM-ATTEMPT-SUBMIT, -EXIT, ST-C-EXAM-ATTEMPT-SUBMIT, -EXIT)', async () => {
    const onConfirmChange = vi.fn()
    const first = renderWithIntl(<ExamAttemptView {...props({ onConfirmChange })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Nộp bài' }))
    expect(onConfirmChange).toHaveBeenCalledWith('submit')
    first.unmount()
    const onSubmitConfirmed = vi.fn()
    const second = renderWithIntl(<ExamAttemptView {...props({ confirm: 'submit', onSubmitConfirmed })} />)
    const dialog = await screen.findByRole('alertdialog', { name: 'Nộp bài?' })
    expect(dialog).toHaveTextContent('Còn 1 câu chưa trả lời.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Nộp bài' }))
    expect(onSubmitConfirmed).toHaveBeenCalled()
    second.unmount()
    renderWithIntl(<ExamAttemptView {...props({ confirm: 'exit' })} />)
    expect(await screen.findByRole('alertdialog', { name: 'Thoát làm bài?' })).toHaveTextContent(/Đồng hồ vẫn chạy/)
  })

  it('practice: checks the question, then shows right and wrong with the explanation (ACT-C-EXAM-ATTEMPT-CHECK, ST-C-EXAM-ATTEMPT-LOCKED)', async () => {
    const onCheck = vi.fn()
    const first = renderWithIntl(<ExamAttemptView {...props({ mode: 'practice', interaction: 'check', onCheck, question: { ...props().question!, answer: 1 } })} />)
    assertScreenContracts(first.container)
    await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(onCheck).toHaveBeenCalled()
    first.unmount()
    const revealed = { rightAnswer: 2, explanation: 'Câu thứ ba nói về thời tiết.', transcript: '' }
    const second = renderWithIntl(<ExamAttemptView {...props({ mode: 'practice', interaction: 'check', question: { ...props().question!, answer: 1, checked: true, isCorrect: false, revealed } })} />)
    expect(screen.getByText('Chưa đúng')).toBeInTheDocument()
    expect(screen.getByText('Câu thứ ba nói về thời tiết.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /날씨가 좋아서.*Đáp án đúng/ })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.queryByRole('button', { name: 'Kiểm tra' })).not.toBeInTheDocument()
    assertScreenContracts(second.container)
  })

  it('keeps answers and explanations hidden in a mock (TPK-ATT-02)', () => {
    renderWithIntl(<ExamAttemptView {...props({ question: { ...props().question!, answer: 1 } })} />)
    expect(screen.queryByText('Đáp án đúng')).not.toBeInTheDocument()
    expect(screen.queryByText('Lời giải')).not.toBeInTheDocument()
  })

  it('says what is not saved yet, the time warning, and why it cannot open (ST-C-EXAM-ATTEMPT-ERROR, -TIME-WARNING, -SUBMIT-FAILED)', () => {
    const first = renderWithIntl(<ExamAttemptView {...props({ save: { status: 'unsaved', count: 2 }, warning: 'Còn 5 phút', submitError: 'Chưa nộp được bài vì mất kết nối.' })} />)
    expect(screen.getAllByText('Mất mạng: chưa lưu 2 câu').length).toBeGreaterThan(0)
    expect(screen.getByText('Còn 5 phút')).toBeInTheDocument()
    expect(screen.getByText('Chưa nộp được bài vì mất kết nối.')).toBeInTheDocument()
    first.unmount()
    const errorView = renderWithIntl(<ExamAttemptView {...props({ status: 'error', errorReason: 'not-downloaded', question: null })} />)
    expect(screen.getByText(/Nội dung đề chưa có trên máy/)).toBeInTheDocument()
    assertScreenContracts(errorView.container)
    errorView.unmount()
    const loadingView = renderWithIntl(<ExamAttemptView {...props({ status: 'loading', question: null })} />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    assertScreenContracts(loadingView.container)
  })

  it('says a trial does not count (TPK-TRY-01)', () => {
    renderWithIntl(<ExamAttemptView {...props({ trialScope: 'Lượt thử · Làm bài thi cả đề' })} />)
    expect(screen.getByText('Lượt thử · Làm bài thi cả đề')).toBeInTheDocument()
    expect(screen.getByText(/Không tính vào số liệu của người học/)).toBeInTheDocument()
  })

  it('moves the player to the part of the question in practice, and lets an exam recording run on', () => {
    const at = (startSeconds: number, playThrough: boolean) => ({ mediaId: 'audio-all', src: 'https://media.example/topik-ii.mp3', startSeconds, rate: 1, autoplay: false, playThrough })
    for (const [playThrough, expected] of [[false, 600], [true, 30]] as const) {
      const view = renderWithIntl(<ExamAttemptView {...props({ audio: at(30, playThrough) })} />)
      const player = () => {
        const audio = view.container.querySelector<HTMLAudioElement>('[data-part="xbar"] audio')
        if (audio === null) throw new Error('missing audio element in top bar')
        return audio
      }
      fireEvent.loadedMetadata(player())
      view.rerender(<ExamAttemptView {...props({ index: 1, audio: at(600, playThrough) })} />)
      fireEvent.loadedMetadata(player())
      expect(player().currentTime).toBe(expected)
      view.unmount()
    }
  })

  it('says that the account takes an exam on another device and offers only to check again or leave (ST-C-EXAM-ATTEMPT-OTHER-DEVICE)', async () => {
    const device = { open: true, checking: false, onRetry: vi.fn(), onLeave: vi.fn() }
    const { rerender } = renderWithIntl(<ExamAttemptView {...props({ device })} />)
    const dialog = screen.getByRole('alertdialog', { name: 'Đang thi trên thiết bị khác' })
    expect(dialog).toHaveTextContent('không dùng đồng thời hai thiết bị')
    await userEvent.keyboard('{Escape}')
    expect(dialog).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra lại' }))
    expect(device.onRetry).toHaveBeenCalledOnce()
    await userEvent.click(screen.getByRole('button', { name: 'Thoát' }))
    expect(device.onLeave).toHaveBeenCalledOnce()
    rerender(<ExamAttemptView {...props({ device: { ...device, checking: true } })} />)
    expect(screen.getByRole('button', { name: 'Kiểm tra lại' })).toBeDisabled()
  })

  it('keeps the same audio element playing across groups that share one listening track and remounts only when mediaId changes', () => {
    const sharedAudio = { mediaId: 'audio-all', src: 'https://media.example/topik-ii.mp3', startSeconds: undefined, rate: 1, autoplay: true }
    const group1: ExamGroup = { ...group, ref: 'g1', skill: 'listening', kind: 'audio', body: '', media: { id: 'audio-all', kind: 'audio' } }
    const group2: ExamGroup = { ...group, ref: 'g2', skill: 'listening', kind: 'audio', body: '', media: { id: 'audio-all', kind: 'audio' } }
    const group3: ExamGroup = { ...group, ref: 'g3', skill: 'listening', kind: 'audio', body: '', media: { id: 'audio-other', kind: 'audio' } }
    const step1: QuestionStep = { group: group1, question: { ...step.question, ref: 'q3', number: 3 } }
    const step2: QuestionStep = { group: group2, question: { ...step.question, ref: 'q4', number: 4 } }
    const step3: QuestionStep = { group: group3, question: { ...step.question, ref: 'q5', number: 5 } }

    const view = renderWithIntl(<ExamAttemptView {...props({ index: 0, question: { ...props().question!, step: step1 }, audio: sharedAudio })} />)
    const before = view.container.querySelector<HTMLAudioElement>('[data-part="xbar"] audio')
    if (before === null) throw new Error('missing audio element in top bar')
    expect(view.container.querySelector('[data-part="att/qsheet"] audio')).toBeNull()
    fireEvent.loadedMetadata(before)
    before.currentTime = 125

    view.rerender(<ExamAttemptView {...props({ index: 1, question: { ...props().question!, step: step2 }, audio: sharedAudio })} />)
    const after = view.container.querySelector<HTMLAudioElement>('[data-part="xbar"] audio')
    expect(after).toBe(before)
    expect(after?.currentTime).toBe(125)
    expect(view.container.querySelector('[data-part="audio/wait"]')).toBeNull()

    view.rerender(
      <ExamAttemptView
        {...props({
          index: 2,
          question: { ...props().question!, step: step3 },
          audio: { ...sharedAudio, mediaId: 'audio-other', src: 'https://media.example/other.mp3' },
        })}
      />,
    )
    const switched = view.container.querySelector<HTMLAudioElement>('[data-part="xbar"] audio')
    expect(switched).not.toBe(before)
    expect(view.container.querySelector('[data-part="audio/wait"]')).not.toBeNull()
  })

  it('renders paired questions together under one group instruction and dispatches per-question actions', async () => {
    const pairedGroup: ExamGroup = {
      ...group,
      ref: 'g-27-28',
      skill: 'listening',
      kind: 'audio',
      body: '',
      instruction: '※ [27~28] 다음을 듣고 물음에 답하십시오.',
      showTogether: true,
    }
    const q27: QuestionStep = {
      group: pairedGroup,
      question: { ...step.question, ref: 'q27', number: 27, prompt: '남자가 여자에게 말하는 의도를 고르십시오.' },
    }
    const q28: QuestionStep = {
      group: pairedGroup,
      question: { ...step.question, ref: 'q28', number: 28, prompt: '들은 내용으로 맞는 것을 고르십시오.' },
    }
    const onAnswer = vi.fn()
    const onCheck = vi.fn()
    const onToggleBookmark = vi.fn()
    const pair = [
      { step: q27, answer: 1, checked: false, isCorrect: null, revealed: null, bookmarked: false, note: '' },
      { step: q28, answer: null, checked: false, isCorrect: null, revealed: null, bookmarked: false, note: '' },
    ]
    renderWithIntl(
      <ExamAttemptView
        {...props({
          mode: 'practice',
          interaction: 'check',
          question: pair[0],
          questions: pair,
          onAnswer,
          onCheck,
          onToggleBookmark,
        })}
      />,
    )
    expect(screen.getAllByText(/\[27~28\]/)).toHaveLength(1)
    const section27 = screen.getByRole('region', { name: 'Câu 27' })
    const section28 = screen.getByRole('region', { name: 'Câu 28' })
    expect(within(section27).getByText('남자가 여자에게 말하는 의도를 고르십시오.')).toBeInTheDocument()
    expect(within(section28).getByText('들은 내용으로 맞는 것을 고르십시오.')).toBeInTheDocument()

    await userEvent.click(within(section28).getByRole('radio', { name: /날씨가 좋아서/ }))
    expect(onAnswer).toHaveBeenCalledWith(2, 'q28')

    await userEvent.click(within(section27).getByRole('button', { name: 'Kiểm tra' }))
    expect(onCheck).toHaveBeenCalledWith('q27')

    await userEvent.click(within(section28).getByRole('button', { name: 'Đánh dấu' }))
    expect(onToggleBookmark).toHaveBeenCalledWith('q28')
  })

  it('stays in calm focus mode on --surface-tint with a top progress track, elevated question card, and framed loading skeleton', () => {
    const { container, rerender } = renderWithIntl(<ExamAttemptView {...props()} />)
    expect(container.firstElementChild).toHaveClass('bg-surface-tint')
    expect(container.querySelector('.bg-stage')).toBeNull()
    const progress = screen.getByRole('progressbar', { name: 'Đã trả lời 1/2 câu' })
    expect(progress).toHaveAttribute('aria-valuenow', '50')
    expect(container.querySelector('[data-part="att/qsheet"]')?.parentElement).toHaveClass('bg-surface-raised', 'border-border')
    rerender(<ExamAttemptView {...props({ status: 'loading', question: null })} />)
    const loading = screen.getByRole('status', { name: 'Đang tải…' })
    expect(loading).toHaveAttribute('aria-busy', 'true')
    expect(loading.parentElement).toHaveClass('bg-surface-raised', 'border-border')
  })

  it('uses StickyBar with z-30 for the top bar and renders mobile icon-only labels in a single horizontal tool row', () => {
    const { container } = renderWithIntl(<ExamAttemptView {...props()} />)
    const topBar = container.querySelector('[data-part="xbar"]')!
    expect(topBar).toHaveAttribute('data-slot', 'sticky-bar')
    expect(topBar).toHaveClass('sticky', 'z-30')

    const tools = container.querySelector('[data-part="att/tools"]')!
    expect(tools.querySelector('[data-slot="action-group"]')).toBeNull()
    const mark = within(tools as HTMLElement).getByRole('button', { name: 'Đánh dấu' })
    const note = within(tools as HTMLElement).getByRole('button', { name: 'Thêm ghi chú' })
    expect(within(mark).getByText('Đánh dấu')).toHaveClass('max-md:sr-only')
    expect(within(note).getByText('Thêm ghi chú')).toHaveClass('max-md:sr-only')
    expect(within(tools as HTMLElement).getByText('Đã lưu')).toBeInTheDocument()
  })
})
