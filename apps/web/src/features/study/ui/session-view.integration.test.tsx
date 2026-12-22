import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import type { SessionCard } from '../domain/session-card'
import { FillGame } from './fill-game'
import { GUESS_LOCK_MS, GuessGame } from './guess-game'
import { MATCH_LOCK_MS, MatchGame } from './match-game'
import { RecallGame } from './recall-game'
import { ReviewStep } from './review-step'

const face = (text: string, lang: string) => ({ text, lang, dir: 'ltr' as const, languageLabel: lang.toUpperCase() })
const card = (id: string, word: string, meaning: string): SessionCard => ({ cardId: id, front: face(word, 'ko'), back: face(meaning, 'vi') })
const BIBIMBAP = card('c1', '비빔밥', 'cơm trộn')
const KIMCHI = card('c2', '김치', 'kim chi')

describe('the games of a session', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('Review shows both faces and moves either way (S07; Thẻ trước is off on the first page)', () => {
    const onBack = vi.fn()
    const onNext = vi.fn()
    renderWithIntl(<ReviewStep card={BIBIMBAP} deckName="Món ăn" position="Thẻ mới 1 trên 2" canGoBack={false} onBack={onBack} onNext={onNext} />)
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    expect(screen.getByText('cơm trộn')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thẻ trước' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(onNext).toHaveBeenCalledTimes(2)
    expect(onBack).not.toHaveBeenCalled()
  })

  it('Review moves a page with a horizontal swipe past half the card, and snaps back on a short one (BR-REVW-002, BR-REVW-004)', () => {
    const onBack = vi.fn()
    const onNext = vi.fn()
    renderWithIntl(<ReviewStep card={BIBIMBAP} deckName="Món ăn" position="Thẻ mới 2 trên 3" canGoBack onBack={onBack} onNext={onNext} />)
    const pager = screen.getByRole('group', { name: 'Xem lại thẻ' })
    Object.defineProperty(pager, 'clientWidth', { value: 300 })
    const swipe = (from: number, to: number) => {
      fireEvent.pointerDown(pager, { pointerId: 1, clientX: from, clientY: 100, isPrimary: true })
      fireEvent.pointerMove(pager, { pointerId: 1, clientX: (from + to) / 2, clientY: 102 })
      act(() => vi.advanceTimersByTime(400))
      fireEvent.pointerMove(pager, { pointerId: 1, clientX: to, clientY: 104 })
      fireEvent.pointerUp(pager, { pointerId: 1, clientX: to, clientY: 104 })
    }
    swipe(250, 200)
    expect(onNext).not.toHaveBeenCalled()
    swipe(260, 60)
    expect(onNext).toHaveBeenCalledTimes(1)
    swipe(40, 240)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('Recall hides the word until Hiện đáp án, then grades it (ST-C-GAME-RECALL-HIDDEN, -REVEALED)', () => {
    const onAnswer = vi.fn()
    const onRevealed = vi.fn()
    renderWithIntl(<RecallGame card={BIBIMBAP} deckName={null} position="Thẻ 1 trên 2" timerSeconds={10} onAnswer={onAnswer} onRevealed={onRevealed} onSpeak={vi.fn()} />)
    expect(screen.queryByText('비빔밥')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Đọc to' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    expect(onRevealed).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Đọc to' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Nhớ được' }))
    fireEvent.click(screen.getByRole('button', { name: 'Đã quên' }))
    expect(onAnswer).toHaveBeenCalledTimes(1)
    expect(onAnswer).toHaveBeenCalledWith(true)
  })

  it.each(['1', '2'])('Recall reveals with Space, replays with R and grades once with %s', (key) => {
    const onAnswer = vi.fn()
    const onSpeak = vi.fn()
    renderWithIntl(<RecallGame card={BIBIMBAP} deckName={null} position="Thẻ 1 trên 2" timerSeconds={10} onAnswer={onAnswer} onSpeak={onSpeak} />)
    fireEvent.keyDown(window, { key: 'r' })
    fireEvent.keyDown(window, { key })
    expect(onSpeak).not.toHaveBeenCalled()
    expect(onAnswer).not.toHaveBeenCalled()
    fireEvent.keyDown(window, { key: ' ' })
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'R' })
    expect(onSpeak).toHaveBeenCalledTimes(1)
    fireEvent.keyDown(window, { key })
    fireEvent.keyDown(window, { key })
    expect(onAnswer).toHaveBeenCalledTimes(1)
    expect(onAnswer).toHaveBeenCalledWith(key === '2')
  })

  it('Recall ignores keyboard shortcuts while paused', () => {
    const onAnswer = vi.fn()
    const onSpeak = vi.fn()
    const { rerender } = renderWithIntl(<RecallGame card={BIBIMBAP} deckName={null} position="Thẻ 1 trên 2" timerSeconds={10} onAnswer={onAnswer} onSpeak={onSpeak} paused />)
    fireEvent.keyDown(window, { key: ' ' })
    expect(screen.queryByText('비빔밥')).not.toBeInTheDocument()
    rerender(<RecallGame card={BIBIMBAP} deckName={null} position="Thẻ 1 trên 2" timerSeconds={10} onAnswer={onAnswer} onSpeak={onSpeak} paused={false} />)
    fireEvent.keyDown(window, { key: ' ' })
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    rerender(<RecallGame card={BIBIMBAP} deckName={null} position="Thẻ 1 trên 2" timerSeconds={10} onAnswer={onAnswer} onSpeak={onSpeak} paused />)
    fireEvent.keyDown(window, { key: 'R' })
    fireEvent.keyDown(window, { key: '2' })
    expect(onSpeak).not.toHaveBeenCalled()
    expect(onAnswer).not.toHaveBeenCalled()
  })

  it('Recall never shows more seconds than its limit, even when the timer starts late', () => {
    const props = { card: BIBIMBAP, deckName: null, position: '1', onAnswer: vi.fn(), timerSeconds: 10 }
    const { rerender } = renderWithIntl(<RecallGame {...props} paused />)
    act(() => vi.advanceTimersByTime(3_000))
    rerender(<RecallGame {...props} />)
    expect(screen.getByText('Còn 10 giây')).toBeInTheDocument()
  })

  it('Recall stops its timer while the app is hidden and goes on from there (§3.4)', () => {
    let visibility: DocumentVisibilityState = 'visible'
    const spy = vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility)
    const show = (next: DocumentVisibilityState) =>
      act(() => {
        visibility = next
        document.dispatchEvent(new Event('visibilitychange'))
      })
    renderWithIntl(<RecallGame card={BIBIMBAP} deckName={null} position="1" onAnswer={vi.fn()} timerSeconds={10} />)
    act(() => vi.advanceTimersByTime(3_000))
    show('hidden')
    act(() => vi.advanceTimersByTime(60_000))
    show('visible')
    expect(screen.queryByText('비빔밥')).not.toBeInTheDocument()
    expect(screen.getByText('Còn 7 giây')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(7_000))
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    spy.mockRestore()
  })

  it('Recall resets a changed timer while hidden and preserves remaining time across pause and resume', () => {
    const onAnswer = vi.fn()
    const props = { card: BIBIMBAP, deckName: null, position: '1', onAnswer }
    const { rerender } = renderWithIntl(<RecallGame {...props} timerSeconds={10} />)
    act(() => vi.advanceTimersByTime(3_000))
    expect(screen.getByText('Còn 7 giây')).toBeInTheDocument()
    rerender(<RecallGame {...props} timerSeconds={10} paused />)
    act(() => vi.advanceTimersByTime(4_000))
    expect(screen.getByText('Còn 7 giây')).toBeInTheDocument()
    rerender(<RecallGame {...props} timerSeconds={10} />)
    act(() => vi.advanceTimersByTime(2_000))
    expect(screen.getByText('Còn 5 giây')).toBeInTheDocument()
    rerender(<RecallGame {...props} timerSeconds={10} paused />)
    rerender(<RecallGame {...props} timerSeconds={12} paused />)
    expect(screen.getByText('Còn 12 giây')).toBeInTheDocument()
    rerender(<RecallGame {...props} timerSeconds={12} />)
    act(() => vi.advanceTimersByTime(11_000))
    expect(screen.queryByText('비빔밥')).not.toBeInTheDocument()
    act(() => vi.advanceTimersByTime(1_000))
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
  })

  it('Recall says where the card goes with each grade in Ôn tập (concept S09)', () => {
    renderWithIntl(<RecallGame card={BIBIMBAP} deckName={null} position="Thẻ 1 trên 2" timerSeconds={10} onAnswer={vi.fn()} gradeHints={{ forgot: 'Sang hộp 1', remembered: 'Sang hộp 3' }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }))
    expect(screen.getByRole('button', { name: /Đã quên.*Sang hộp 1/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Nhớ được.*Sang hộp 3/ })).toBeInTheDocument()
  })

  it('Recall: when time is up the word shows and only Tiếp is left, which counts wrong (BR-RCLL-006)', () => {
    const onAnswer = vi.fn()
    renderWithIntl(<RecallGame card={BIBIMBAP} deckName={null} position="Thẻ 1 trên 2" timerSeconds={2} onAnswer={onAnswer} />)
    act(() => vi.advanceTimersByTime(2_100))
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nhớ được' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp' }))
    expect(onAnswer).toHaveBeenCalledWith(false)
  })

  it('Guess: a wrong pick paints only that option and locks 0.7 s; a right pick holds the question until read (ST-C-GAME-GUESS-WRONG, -CORRECT)', () => {
    const onPick = vi.fn()
    const onBusyChange = vi.fn()
    let done = () => undefined as void
    const onRight = vi.fn((finish: () => void) => {
      done = finish
    })
    const options = [
      { cardId: 'c2', text: 'kim chi' },
      { cardId: 'c1', text: 'cơm trộn' },
    ]
    renderWithIntl(<GuessGame card={BIBIMBAP} deckName={null} position="Thẻ 1 trên 2" options={options} onPick={onPick} onRight={onRight} onBusyChange={onBusyChange} />)
    const wrong = screen.getByRole('button', { name: /kim chi/ })
    fireEvent.click(wrong)
    expect(wrong).toHaveAttribute('data-feedback', 'wrong')
    expect(screen.getByRole('button', { name: /cơm trộn/ })).not.toHaveAttribute('data-feedback')
    fireEvent.click(screen.getByRole('button', { name: /cơm trộn/ }))
    expect(onPick).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(GUESS_LOCK_MS))
    expect(wrong).not.toHaveAttribute('data-feedback')
    fireEvent.keyDown(window, { key: '2' })
    expect(onPick).toHaveBeenLastCalledWith(true, true)
    expect(onBusyChange).toHaveBeenLastCalledWith(true)
    act(() => done())
    expect(onBusyChange).toHaveBeenLastCalledWith(false)
  })

  it('Match: a wrong pair is reported and unlocked after 0.7 s; a right pair fades and keeps its place (ST-C-GAME-MATCH-WRONG, -MATCHED)', () => {
    const onPair = vi.fn()
    const onBusyChange = vi.fn()
    renderWithIntl(
      <MatchGame
        block={[BIBIMBAP, KIMCHI]}
        matched={new Set()}
        progress={(paired) => `đã ghép ${paired}`}
        onPair={onPair}
        onRight={(_, finish) => finish()}
        onBusyChange={onBusyChange}
        random={() => 0.99}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
    expect(screen.getByRole('button', { name: '비빔밥' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'kim chi' }))
    expect(onPair).toHaveBeenLastCalledWith('c1', false)
    expect(screen.getByRole('button', { name: 'kim chi' })).toHaveAttribute('data-feedback', 'wrong')
    act(() => vi.advanceTimersByTime(MATCH_LOCK_MS))
    fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
    fireEvent.click(screen.getByRole('button', { name: 'cơm trộn' }))
    expect(onPair).toHaveBeenLastCalledWith('c1', true)
    act(() => vi.advanceTimersByTime(200))
    expect(screen.queryByRole('button', { name: '비빔밥' })).not.toBeInTheDocument()
    expect(screen.getByText('đã ghép 1')).toBeInTheDocument()
    expect(onBusyChange).toHaveBeenLastCalledWith(false)
  })

  it('Fill: wrong shows the wrong part and the word, Thử lại types again, Tôi đúng counts right (ST-C-GAME-FILL-WRONG, -REVEALED)', () => {
    const onResolve = vi.fn()
    const onShown = vi.fn()
    renderWithIntl(
      <FillGame
        card={BIBIMBAP}
        deckName={null}
        position="Thẻ 1 trên 2"
        label="Câu trả lời của bạn"
        check={(typed) => typed === '비빔밥'}
        wrongParts={(typed) => [{ text: typed, wrong: true }]}
        onResolve={onResolve}
        onRight={(finish) => finish()}
        onBusyChange={vi.fn()}
        keyboardMode="system"
        onShown={onShown}
        onForget={vi.fn()}
      />,
    )
    const input = screen.getByLabelText('Câu trả lời của bạn')
    fireEvent.change(input, { target: { value: '김밥' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(screen.getByText('김밥')).toBeInTheDocument()
    expect(screen.getByText('비빔밥')).toBeInTheDocument()
    expect(onShown).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Tôi quên từ này' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onResolve).toHaveBeenLastCalledWith('typed_wrong_then_retry')
    fireEvent.click(screen.getByRole('button', { name: 'Trợ giúp' }))
    expect(screen.queryByRole('button', { name: 'Tôi đúng' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onResolve).toHaveBeenLastCalledWith('revealed')
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '비빔밥' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(onResolve).toHaveBeenLastCalledWith('typed_correct')
  })
})
