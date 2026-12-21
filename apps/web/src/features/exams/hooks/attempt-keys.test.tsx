import { fireEvent } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { AttemptKeys, type AttemptKeysProps } from './attempt-keys'

function keys(overrides: Partial<AttemptKeysProps> = {}): AttemptKeysProps {
  return { enabled: true, onDigit: vi.fn(), onPrimary: vi.fn(), onPrevious: vi.fn(), onNext: vi.fn(), onFlag: vi.fn(), onExit: vi.fn(), ...overrides }
}

describe('AttemptKeys (ACT-C-EXAM-ATTEMPT-BOOKMARK)', () => {
  it('flags the question with F, on any keyboard layout, and leaves the other keys to their own action', () => {
    const props = keys()
    renderWithIntl(<AttemptKeys {...props} />)
    fireEvent.keyDown(document, { key: 'f', code: 'KeyF' })
    fireEvent.keyDown(document, { key: 'F', code: 'KeyF' })
    fireEvent.keyDown(document, { key: 'а', code: 'KeyF' })
    expect(props.onFlag).toHaveBeenCalledTimes(3)
    fireEvent.keyDown(document, { key: '2', code: 'Digit2' })
    fireEvent.keyDown(document, { key: 'ArrowRight', code: 'ArrowRight' })
    expect(props.onDigit).toHaveBeenCalledWith(2)
    expect(props.onNext).toHaveBeenCalledTimes(1)
    expect(props.onFlag).toHaveBeenCalledTimes(3)
  })

  it('changes question with ←/→ on a focused answer instead of letting the radio group change the answer', () => {
    const props = keys()
    const radioKeys = vi.fn()
    const view = renderWithIntl(
      <>
        <AttemptKeys {...props} />
        <div role="radiogroup" onKeyDown={(event) => radioKeys(event.key)}>
          <div role="radio" aria-checked="true" tabIndex={0}>
            One
          </div>
        </div>
      </>,
    )
    const radio = view.getByRole('radio', { name: 'One' })
    fireEvent.keyDown(radio, { key: 'ArrowRight', code: 'ArrowRight' })
    fireEvent.keyDown(radio, { key: 'ArrowLeft', code: 'ArrowLeft' })
    expect(props.onNext).toHaveBeenCalledTimes(1)
    expect(props.onPrevious).toHaveBeenCalledTimes(1)
    expect(radioKeys).not.toHaveBeenCalled()
    fireEvent.keyDown(radio, { key: 'ArrowDown', code: 'ArrowDown' })
    expect(radioKeys).toHaveBeenCalledWith('ArrowDown')
  })

  it('does not flag while the learner types, holds a modifier, or the keys are off', () => {
    const props = keys()
    const view = renderWithIntl(
      <>
        <AttemptKeys {...props} />
        <input aria-label="note" />
      </>,
    )
    fireEvent.keyDown(view.getByRole('textbox', { name: 'note' }), { key: 'f', code: 'KeyF' })
    fireEvent.keyDown(document, { key: 'f', code: 'KeyF', ctrlKey: true })
    expect(props.onFlag).not.toHaveBeenCalled()
    const off = keys({ enabled: false })
    view.rerender(<AttemptKeys {...off} />)
    fireEvent.keyDown(document, { key: 'f', code: 'KeyF' })
    expect(off.onFlag).not.toHaveBeenCalled()
  })

  it('ignores repeated keydown events on digit, flag, confirm, and escape', () => {
    const props = keys()
    renderWithIntl(<AttemptKeys {...props} />)
    fireEvent.keyDown(document, { key: 'f', code: 'KeyF', repeat: true })
    fireEvent.keyDown(document, { key: '2', code: 'Digit2', repeat: true })
    fireEvent.keyDown(document, { key: 'Enter', code: 'Enter', repeat: true })
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape', repeat: true })
    expect(props.onFlag).not.toHaveBeenCalled()
    expect(props.onDigit).not.toHaveBeenCalled()
    expect(props.onPrimary).not.toHaveBeenCalled()
    expect(props.onExit).not.toHaveBeenCalled()
  })

  it.each(['dialog', 'alertdialog', 'menu'] as const)('suppresses all shortcuts while a %s overlay is open', (role) => {
    const props = keys()
    const view = renderWithIntl(
      <>
        <AttemptKeys {...props} />
        <div role={role}>
          <button type="button">Inside</button>
        </div>
      </>,
    )
    const inside = view.getByRole('button', { name: 'Inside' })
    for (const target of [document, inside]) {
      fireEvent.keyDown(target, { key: 'f', code: 'KeyF' })
      fireEvent.keyDown(target, { key: '1', code: 'Digit1' })
      fireEvent.keyDown(target, { key: 'ArrowLeft', code: 'ArrowLeft' })
      fireEvent.keyDown(target, { key: 'ArrowRight', code: 'ArrowRight' })
      fireEvent.keyDown(target, { key: 'Enter', code: 'Enter' })
      fireEvent.keyDown(target, { key: 'Escape', code: 'Escape' })
    }
    expect(props.onFlag).not.toHaveBeenCalled()
    expect(props.onDigit).not.toHaveBeenCalled()
    expect(props.onPrevious).not.toHaveBeenCalled()
    expect(props.onNext).not.toHaveBeenCalled()
    expect(props.onPrimary).not.toHaveBeenCalled()
    expect(props.onExit).not.toHaveBeenCalled()
  })
})
