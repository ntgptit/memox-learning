import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { CardsView, type CardsViewProps } from './cards-view'

function setup(overrides: Partial<CardsViewProps> = {}) {
  const props: CardsViewProps = {
    fontSteps: [{ modifier: 2, offset: -1 }, { modifier: 3, offset: 0 }, { modifier: 4, offset: 1 }],
    fonts: [{ code: 'ko', name: 'Tiếng Hàn', modifier: 3 }],
    checkDuplicates: true,
    duplicatesInAllDecks: false,
    onFont: vi.fn(),
    onCheckDuplicates: vi.fn(),
    onDuplicatesInAllDecks: vi.fn(),
    ...overrides,
  }
  renderWithIntl(<CardsView {...props} />)
  return props
}

describe('CardsView (SCR-C-SETTINGS-CARDS)', () => {
  it('sets the card text size of a language in steps from the default', async () => {
    const user = userEvent.setup()
    const props = setup()
    const select = screen.getByRole('combobox', { name: 'Cỡ chữ Tiếng Hàn' })
    expect(select).toHaveTextContent('Mặc định')
    await user.click(select)
    await user.click(await screen.findByRole('option', { name: '+1' }))
    expect(props.onFont).toHaveBeenCalledWith('ko', 4)
  })

  it('saves the duplicate warning; how far it looks is locked while it is off (ACT-C-SETTINGS-CARDS-DUPES)', async () => {
    const user = userEvent.setup()
    const props = setup({ checkDuplicates: false })
    expect(screen.getByRole('switch', { name: 'Tìm trong mọi bộ' })).toHaveAttribute('data-disabled')
    await user.click(screen.getByRole('switch', { name: 'Cảnh báo từ trùng' }))
    expect(props.onCheckDuplicates).toHaveBeenCalledWith(true)
  })
})
