import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { KeyboardMode } from '@/shared/lib/keyboard-mode'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { SessionCard } from '../domain/session-card'
import { FillGame } from './fill-game'
import { SessionFrame } from './session-frame'

const face = (text: string, lang: string) => ({ text, lang, dir: 'ltr' as const, languageLabel: lang.toUpperCase() })
const KOREAN: SessionCard = { cardId: 'c1', front: face('한국', 'ko'), back: face('Hàn Quốc', 'vi') }
const ENGLISH: SessionCard = { cardId: 'c2', front: face('school', 'en'), back: face('trường học', 'vi') }

function renderFill({ card = KOREAN, keyboardMode = 'custom' as KeyboardMode | null } = {}) {
  const onResolve = vi.fn()
  const onRight = vi.fn((done: () => void) => done())
  renderWithIntl(
    <FillGame
      card={card}
      deckName={null}
      position="Thẻ 1 trên 3"
      label="Câu trả lời của bạn"
      check={(typed) => typed === card.front.text}
      wrongParts={(typed) => [{ text: typed, wrong: true }]}
      onResolve={onResolve}
      onRight={onRight}
      onBusyChange={vi.fn()}
      keyboardMode={keyboardMode}
    />,
  )
  return { onResolve, onRight, field: () => screen.getByLabelText<HTMLInputElement>('Câu trả lời của bạn') }
}

const tap = (name: string) => fireEvent.pointerDown(screen.getByRole('button', { name }), { button: 0 })
const type = (...keys: string[]) => keys.forEach(tap)
const keyboard = () => screen.queryByRole('group', { name: 'Bàn phím tiếng Hàn' })

afterEach(() => {
  vi.useRealTimers()
})

describe('FillGame with the Hangul keyboard', () => {
  it('joins jamo into syllables in the field', () => {
    const { field } = renderFill()
    type('ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ')
    expect(field().value).toBe('한국')
  })

  it('Shift gives one doubled letter, then the plain keys come back', () => {
    const { field } = renderFill()
    tap('Chữ đôi')
    expect(screen.getByRole('button', { name: 'Chữ đôi' })).toHaveAttribute('aria-pressed', 'true')
    type('ㅆ', 'ㅏ')
    expect(field().value).toBe('싸')
    expect(screen.getByRole('button', { name: 'Chữ đôi' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('button', { name: "ㅆ" })).not.toBeInTheDocument()
  })

  it('Erase takes one jamo, and keeps erasing while held', () => {
    vi.useFakeTimers()
    const { field } = renderFill()
    type('ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ')
    const erase = screen.getByRole('button', { name: 'Xoá một nét' })
    fireEvent.pointerDown(erase, { button: 0 })
    fireEvent.pointerUp(erase)
    expect(field().value).toBe('한구')
    fireEvent.pointerDown(erase, { button: 0 })
    expect(field().value).toBe('한ㄱ')
    act(() => vi.advanceTimersByTime(300))
    expect(field().value).toBe('한ㄱ')
    act(() => vi.advanceTimersByTime(240))
    fireEvent.pointerUp(erase)
    expect(field().value).toBe('하')
    act(() => vi.advanceTimersByTime(500))
    expect(field().value).toBe('하')
  })

  it('Enter checks the answer: right resolves the card, the feedback takes the keys’ place', () => {
    const { onResolve } = renderFill()
    expect(screen.getByRole('button', { name: 'Kiểm tra đáp án' })).toBeDisabled()
    type('ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅜ', 'ㄱ')
    tap('Kiểm tra đáp án')
    expect(onResolve).toHaveBeenCalledWith('typed_correct')
    expect(keyboard()).not.toBeInTheDocument()
    expect(screen.getByText('Chính xác!')).toBeInTheDocument()
  })

  it('a wrong answer shows the feedback dock with Tôi đúng and Thử lại; Thử lại brings the keys back', () => {
    const { onResolve, field } = renderFill()
    type('ㅎ', 'ㅏ', 'ㄴ')
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(screen.getByText('Chưa chính xác')).toBeInTheDocument()
    expect(screen.getByText('한국')).toBeInTheDocument()
    expect(keyboard()).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(onResolve).toHaveBeenLastCalledWith('typed_wrong_then_retry')
    expect(keyboard()).toBeInTheDocument()
    expect(field().value).toBe('')
  })

  it('Trợ giúp shows the answer in the dock with Thử lại only', () => {
    renderFill()
    fireEvent.click(screen.getByRole('button', { name: 'Trợ giúp' }))
    const revealed = screen.getByText('Đáp án đã hiện')
    expect(revealed).toBeInTheDocument()
    expect(revealed.closest('[data-slot="fill-feedback-dock"]')).toHaveClass('bg-surface-raised', 'border-border', 'shadow-card-rest')
    expect(screen.queryByRole('button', { name: 'Tôi đúng' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
  })

  it('hides and shows the keys by hand; the field keeps the device keyboard down only while they are up', () => {
    const { field } = renderFill()
    expect(field()).toHaveAttribute('inputmode', 'none')
    fireEvent.click(screen.getByRole('button', { name: 'Ẩn bàn phím tiếng Hàn' }))
    expect(keyboard()).not.toBeInTheDocument()
    expect(field()).not.toHaveAttribute('inputmode')
    expect(screen.getByRole('button', { name: 'Kiểm tra' })).toBeInTheDocument()
    const show = screen.getByRole('button', { name: 'Hiện bàn phím tiếng Hàn' })
    expect(show).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(show)
    expect(keyboard()).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ẩn bàn phím tiếng Hàn' })).toHaveAttribute('aria-expanded', 'true')
  })

  it('draws no app keyboard when Settings → Input is the device keyboard', () => {
    const { field } = renderFill({ keyboardMode: 'system' })
    expect(keyboard()).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hiện bàn phím tiếng Hàn' })).not.toBeInTheDocument()
    expect(field()).not.toHaveAttribute('inputmode')
  })

  it('draws no app keyboard for an answer that is not Korean', () => {
    renderFill({ card: ENGLISH })
    expect(keyboard()).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hiện bàn phím tiếng Hàn' })).not.toBeInTheDocument()
  })

  it('automatic mode keeps the keys folded with a mouse and opens them under a finger', () => {
    renderFill({ keyboardMode: 'auto' })
    expect(keyboard()).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Hiện bàn phím tiếng Hàn' })).toBeInTheDocument()
  })

  it('names every key for assistive technology', () => {
    renderFill()
    const group = keyboard()!
    expect(group).toBeInTheDocument()
    for (const name of ['1', '0', 'ㅂ', 'ㅔ', 'ㅁ', 'ㅣ', 'ㅋ', 'ㅡ', ',', '.']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
    for (const name of ['Chữ đôi', 'Xoá một nét', 'Dấu cách', 'Kiểm tra đáp án', 'Ẩn bàn phím tiếng Hàn']) expect(screen.getByRole('button', { name })).toBeInTheDocument()
  })
})

describe('FillGame answer feedback', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'vibrate')
  })
  const vibrate = () => {
    const spy = vi.fn(() => true)
    Object.defineProperty(navigator, 'vibrate', { value: spy, configurable: true })
    return spy
  }

  it('a right answer pops the field and buzzes once', () => {
    const buzz = vibrate()
    const { field } = renderFill({ keyboardMode: 'system' })
    fireEvent.change(field(), { target: { value: '한국' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(buzz).toHaveBeenCalledWith(20)
    expect(field().closest('[data-answer]')).toHaveAttribute('data-answer', 'correct')
    expect(field().closest('[data-answer]')!.className).toContain('animate-pop')
  })

  it('a wrong answer shakes what shows it and buzzes twice; Thử lại clears it', () => {
    const buzz = vibrate()
    renderFill({ keyboardMode: 'system' })
    fireEvent.change(screen.getByLabelText('Câu trả lời của bạn'), { target: { value: '한' } })
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(buzz).toHaveBeenCalledWith([40, 60, 40])
    const box = screen.getByText('Chưa khớp với đáp án').closest('[data-answer]')!
    expect(box.className).toContain('animate-shake')
    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(screen.getByLabelText('Câu trả lời của bạn').closest('[data-answer]')).toBeNull()
  })

  it('with the keys up, a wrong answer shakes the field above the feedback', () => {
    vibrate()
    const { field } = renderFill()
    type('ㅎ', 'ㅏ', 'ㄴ')
    fireEvent.click(screen.getByRole('button', { name: 'Kiểm tra' }))
    expect(field().closest('[data-answer]')!.className).toContain('animate-shake')
  })

  it('satisfies Layer 3/4 DOM screen contracts inside SessionFrame for docked and system keyboard modes (SCR-C-GAME-FILL)', () => {
    const dockedView = renderWithIntl(
      <SessionFrame title="Món ăn Hàn Quốc" exitLabel="Thoát phiên học" onExit={vi.fn()} counter="1 / 3" progress={33} progressLabel="Tiến độ phiên học">
        <FillGame
          card={KOREAN}
          deckName="Món ăn Hàn Quốc"
          position="Thẻ 1 trên 3"
          label="Câu trả lời của bạn"
          check={(typed) => typed === KOREAN.front.text}
          wrongParts={(typed) => [{ text: typed, wrong: true }]}
          onResolve={vi.fn()}
          onRight={vi.fn()}
          onBusyChange={vi.fn()}
          keyboardMode="custom"
        />
      </SessionFrame>,
    )
    assertScreenContracts(dockedView.container)
    fireEvent.click(screen.getByRole('button', { name: 'Trợ giúp' }))
    assertScreenContracts(dockedView.container)
    dockedView.unmount()

    const systemView = renderWithIntl(
      <SessionFrame title="Món ăn Hàn Quốc" exitLabel="Thoát phiên học" onExit={vi.fn()} counter="1 / 3" progress={33} progressLabel="Tiến độ phiên học">
        <FillGame
          card={ENGLISH}
          deckName="Business English"
          position="Thẻ 1 trên 3"
          label="Câu trả lời của bạn"
          check={(typed) => typed === ENGLISH.front.text}
          wrongParts={(typed) => [{ text: typed, wrong: true }]}
          onResolve={vi.fn()}
          onRight={vi.fn()}
          onBusyChange={vi.fn()}
          keyboardMode="system"
        />
      </SessionFrame>,
    )
    assertScreenContracts(systemView.container)
  })
})
