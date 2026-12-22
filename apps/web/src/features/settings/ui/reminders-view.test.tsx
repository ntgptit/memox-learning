import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { RemindersView, type RemindersViewProps } from './reminders-view'

function setup(overrides: Partial<RemindersViewProps> = {}) {
  const props: RemindersViewProps = {
    enabled: true,
    denied: false,
    windows: [{ start: '08:00', end: '21:00' }],
    maxWindows: 4,
    timeOptions: () => ['08:00', '09:00', '21:00'],
    onToggle: vi.fn(),
    onChange: vi.fn(),
    onRemove: vi.fn(),
    onAdd: vi.fn(),
    onOpenSettings: vi.fn(),
    ...overrides,
  }
  const { container } = renderWithIntl(
    <div className="flex flex-col gap-6">
      <RemindersView {...props} />
    </div>,
  )
  assertScreenContracts(container)
  return props
}

describe('RemindersView (SCR-C-SETTINGS-REMINDERS)', () => {
  it('turns reminders off and adds a window; the last window cannot be removed (ACT-C-SETTINGS-REMINDERS-TOGGLE, -WINDOW)', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('switch', { name: 'Nhắc khi có thẻ đến hạn' }))
    expect(props.onToggle).toHaveBeenCalledWith(false)
    expect(screen.getByRole('button', { name: 'Xoá khung 08:00–21:00' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Thêm khung giờ' }))
    expect(props.onAdd).toHaveBeenCalledTimes(1)
  })

  it('locks the switch and leads to the system settings when the OS has notifications off (ST-C-SETTINGS-REMINDERS-DENIED)', async () => {
    const user = userEvent.setup()
    const props = setup({ denied: true })
    expect(screen.getByRole('switch', { name: 'Nhắc khi có thẻ đến hạn' })).toHaveAttribute('aria-checked', 'false')
    await user.click(screen.getByRole('button', { name: 'Mở cài đặt máy' }))
    expect(props.onOpenSettings).toHaveBeenCalledTimes(1)
  })
})
