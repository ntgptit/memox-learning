import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { NotificationSettingsView } from './notification-settings-view'

describe('NotificationSettingsView (SCR-C-SETTINGS-NOTIFICATIONS)', () => {
  it('shows one switch per group with its state, and saves a change at once', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    const { container } = renderWithIntl(<NotificationSettingsView categories={[{ category: 'class', enabled: true }, { category: 'story', enabled: false }]} onToggle={onToggle} />)
    assertScreenContracts(container)
    expect(screen.getByRole('switch', { name: 'Lớp học' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('switch', { name: 'Truyện' })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    await user.click(screen.getByRole('switch', { name: 'Truyện' }))
    expect(onToggle).toHaveBeenCalledWith('story', true)
  })
})
