import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { InputView } from './input-view'

describe('InputView (SCR-C-SETTINGS-INPUT)', () => {
  it('says what the chosen keyboard does and saves another at once', async () => {
    const user = userEvent.setup()
    const onMode = vi.fn()
    renderWithIntl(<InputView modes={['auto', 'custom', 'system']} mode="auto" onMode={onMode} />)
    expect(screen.getByText(/bàn phím MemoX trên màn cảm ứng/)).toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Bàn phím khi nhập đáp án' }))
    await user.click(await screen.findByRole('option', { name: 'Bàn phím thiết bị' }))
    expect(onMode).toHaveBeenCalledWith('system')
  })
})
