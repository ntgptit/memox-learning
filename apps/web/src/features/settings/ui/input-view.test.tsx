import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { InputView } from './input-view'

describe('InputView (SCR-C-SETTINGS-INPUT)', () => {
  it('switches keyboard mode and lists supported languages', async () => {
    const user = userEvent.setup()
    const onMode = vi.fn()
    const { container } = renderWithIntl(
      <div className="flex flex-col gap-6">
        <InputView modes={['auto', 'custom', 'system']} mode="custom" onMode={onMode} />
      </div>,
    )
    assertScreenContracts(container)
    expect(screen.getByText(/Tiếng Hàn/)).toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Bàn phím khi nhập đáp án' }))
    await user.click(await screen.findByRole('option', { name: 'Bàn phím thiết bị' }))
    expect(onMode).toHaveBeenCalledWith('system')
  })
})
