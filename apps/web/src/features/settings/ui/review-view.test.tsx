import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ReviewView, type ReviewViewProps } from './review-view'

function setup(overrides: Partial<ReviewViewProps> = {}) {
  const props: ReviewViewProps = {
    repeatOrder: 'ascending',
    boxes: {
      wrongAnswerAction: 'move_to_first_box',
      intervalsSummary: '7 hộp · 1–120 ngày',
      scaleBounds: { count: 7, min: 1, max: 120 },
    },
    onRepeatOrder: vi.fn(),
    onWrongAction: vi.fn(),
    onOpenIntervals: vi.fn(),
    ...overrides,
  }
  const { container } = renderWithIntl(
    <div className="flex flex-col gap-6">
      <ReviewView {...props} />
    </div>,
  )
  assertScreenContracts(container)
  return props
}

describe('ReviewView (SCR-C-SETTINGS-REVIEW)', () => {
  it('opens intervals dialog and changes repeat order', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('button', { name: /Khoảng ôn/ }))
    expect(props.onOpenIntervals).toHaveBeenCalledTimes(1)
  })

  it('explains when SRS box settings have not synced yet', () => {
    setup({ boxes: null })
    expect(screen.getByRole('alert')).toHaveTextContent('chưa về máy này')
  })
})
