import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { CardsView } from './cards-view'

describe('CardsView (SCR-C-SETTINGS-CARDS)', () => {
  it('toggles duplicate card warnings and font offsets', async () => {
    const user = userEvent.setup()
    const onCheckDuplicates = vi.fn()
    const { container } = renderWithIntl(
      <div className="flex flex-col gap-6">
        <CardsView
          fontSteps={[{ modifier: 0, offset: 0 }, { modifier: 1, offset: 2 }]}
          fonts={[{ code: 'ko', name: 'Tiếng Hàn', modifier: 0 }]}
          checkDuplicates
          duplicatesInAllDecks={false}
          onFont={vi.fn()}
          onCheckDuplicates={onCheckDuplicates}
          onDuplicatesInAllDecks={vi.fn()}
        />
      </div>,
    )
    assertScreenContracts(container)
    await user.click(screen.getByRole('switch', { name: 'Cảnh báo từ trùng' }))
    expect(onCheckDuplicates).toHaveBeenCalledWith(false)
  })
})
