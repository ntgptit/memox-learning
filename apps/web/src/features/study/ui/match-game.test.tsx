import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { SessionCard } from '../domain/session-card'

import { MatchGame } from './match-game'
import { SessionFrame } from './session-frame'

const card = (id: string, front: string, back: string) => ({ cardId: id, front: { text: front, lang: 'ko' }, back: { text: back, lang: 'vi' } }) as unknown as SessionCard
const BLOCK = [card('c1', '사과', 'quả táo'), card('c2', '배', 'quả lê')]

const vibrate = vi.fn()
beforeEach(() => {
  Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
  vibrate.mockClear()
})
afterEach(() => {
  Reflect.deleteProperty(navigator, 'vibrate')
})

const setup = () => renderWithIntl(<MatchGame block={BLOCK} matched={new Set()} progress={() => ''} onPair={vi.fn()} onRight={vi.fn()} onBusyChange={vi.fn()} random={() => 0} />)

describe('MatchGame, the feel of an answer (answer-feedback)', () => {
  it('ticks on the first tile, buzzes twice and shakes a wrong pair', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: '사과' }))
    expect(vibrate).toHaveBeenLastCalledWith(8)
    const pear = screen.getByRole('button', { name: 'quả lê' })
    fireEvent.click(pear)
    expect(vibrate).toHaveBeenLastCalledWith([40, 60, 40])
    expect(pear.className).toContain('motion-safe:animate-shake')
  })

  it('buzzes once and pops a right pair', () => {
    setup()
    expect(screen.getByRole('status')).toHaveClass('sr-only', 'type-meta')
    fireEvent.click(screen.getByRole('button', { name: '사과' }))
    const apple = screen.getByRole('button', { name: 'quả táo' })
    fireEvent.click(apple)
    expect(vibrate).toHaveBeenLastCalledWith(20)
    expect(apple.className).toContain('motion-safe:animate-pop')
  })

  it('satisfies Layer 3/4 DOM screen contracts inside SessionFrame across active and paired tiles (SCR-C-GAME-MATCH)', () => {
    const { container } = renderWithIntl(
      <SessionFrame title="Món ăn Hàn Quốc" exitLabel="Thoát phiên học" onExit={vi.fn()} counter="1 / 2" progress={50} progressLabel="Tiến độ phiên học">
        <MatchGame block={BLOCK} matched={new Set(['c1'])} progress={() => 'Đã ghép 1/2'} onPair={vi.fn()} onRight={vi.fn()} onBusyChange={vi.fn()} random={() => 0} />
      </SessionFrame>,
    )
    assertScreenContracts(container)
  })

  it('keeps a paired tile the same height as an open one, so the board does not jump', () => {
    renderWithIntl(<MatchGame block={BLOCK} matched={new Set(['c1'])} progress={() => ''} onPair={vi.fn()} onRight={vi.fn()} onBusyChange={vi.fn()} random={() => 0} />)
    expect(screen.getByRole('group')).toHaveClass('auto-rows-fr')
    const paired = screen.getByText('quả táo')
    const open = screen.getByText('quả lê')
    expect(paired.className).toBe(open.className)
    expect(paired.parentElement).toHaveClass('min-h-14', 'px-4', 'py-3', 'md:min-h-16')
  })
})
