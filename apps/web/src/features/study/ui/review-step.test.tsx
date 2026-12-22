import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import type { SessionCard } from '../domain/session-card'
import { createWheelPager } from '../hooks/wheel-pager'

import { ReviewStep } from './review-step'
import { SessionFrame } from './session-frame'

const CARD = { cardId: 'c1', front: { text: '사과', lang: 'ko' }, back: { text: 'quả táo', lang: 'vi' } } as unknown as SessionCard

function setup(canGoBack: boolean) {
  const onNext = vi.fn()
  const onBack = vi.fn()
  renderWithIntl(<ReviewStep card={CARD} deckName={null} position="Thẻ 2 trên 5" canGoBack={canGoBack} onBack={onBack} onNext={onNext} wheelPager={createWheelPager} />)
  return { onNext, onBack, area: screen.getByRole('group') }
}

const wheel = (target: Element, deltaY: number, timeStamp: number, deltaX = 0) => {
  const event = new WheelEvent('wheel', { deltaY, deltaX, bubbles: true, cancelable: true })
  Object.defineProperty(event, 'timeStamp', { value: timeStamp })
  fireEvent(target, event)
  return event
}

describe('ReviewStep, the mouse wheel (ACT-C-LEARN-REVIEW-WHEEL)', () => {
  it('turns one page per gesture down, and back on a gesture up', () => {
    const { onNext, onBack, area } = setup(true)
    wheel(area, 50, 0)
    const second = wheel(area, 50, 20)
    wheel(area, 50, 40)
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(second.defaultPrevented).toBe(true)
    wheel(area, -100, 2000)
    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('turns no page on a sideways move, and none back from the first page', () => {
    const { onNext, onBack, area } = setup(false)
    wheel(area, 10, 0, 200)
    expect(onNext).not.toHaveBeenCalled()
    wheel(area, -100, 2000)
    expect(onBack).not.toHaveBeenCalled()
  })

  it('satisfies Layer 3/4 DOM screen contracts inside SessionFrame (SCR-C-LEARN)', () => {
    const { container } = renderWithIntl(
      <SessionFrame title="Món ăn Hàn Quốc" exitLabel="Thoát phiên học" onExit={vi.fn()} counter="2 / 5" progress={40} progressLabel="Tiến độ phiên học">
        <ReviewStep card={CARD} deckName="Món ăn Hàn Quốc" position="Thẻ 2 trên 5" canGoBack onBack={vi.fn()} onNext={vi.fn()} />
      </SessionFrame>,
    )
    expect(container.querySelector('[data-slot="action-group"][data-part="focusmain/cl"]')).not.toBeNull()
    assertScreenContracts(container)
  })
})
