import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { LearningView, type LearningViewProps } from './learning-view'

function setup(overrides: Partial<LearningViewProps> = {}) {
  const props: LearningViewProps = {
    settings: { shuffleCards: true, windowSize: 10, enabledSteps: ['review', 'match', 'guess', 'recall', 'fill'] },
    synced: true,
    windowSizes: [5, 10, 15, 20],
    onShuffle: vi.fn(),
    onWindowSize: vi.fn(),
    onGame: vi.fn(),
    ...overrides,
  }
  const { container } = renderWithIntl(
    <div className="flex flex-col gap-6">
      <LearningView {...props} />
    </div>,
  )
  assertScreenContracts(container)
  return props
}

describe('LearningView (SCR-C-SETTINGS-LEARNING)', () => {
  it('saves a switch on change', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('switch', { name: 'Xáo trộn thẻ' }))
    expect(props.onShuffle).toHaveBeenCalledWith(false)
    await user.click(screen.getByRole('switch', { name: 'Ghép đôi' }))
    expect(props.onGame).toHaveBeenCalledWith('match', false)
  })

  it('keeps the last game on: its switch is locked (BUSINESS_RULES §2.1)', () => {
    setup({ settings: { shuffleCards: false, windowSize: 10, enabledSteps: ['recall'] } })
    expect(screen.getByRole('switch', { name: 'Nhớ lại' })).toHaveAttribute('data-disabled')
    expect(screen.getByRole('switch', { name: 'Điền' })).not.toHaveAttribute('data-disabled')
  })

  it('locks every control and says why until the account’s settings reach this device', () => {
    setup({ synced: false })
    expect(screen.getByRole('alert')).toHaveTextContent('chưa về máy này')
    expect(screen.getByRole('switch', { name: 'Xáo trộn thẻ' })).toHaveAttribute('data-disabled')
  })
})
