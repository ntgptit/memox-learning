import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { AppearanceView, type AppearanceViewProps } from './appearance-view'

function setup(overrides: Partial<AppearanceViewProps> = {}) {
  const props: AppearanceViewProps = { theme: 'light', textSize: 'md', locale: 'vi', dueToday: 14, onTheme: vi.fn(), onTextSize: vi.fn(), onLocale: vi.fn(), ...overrides }
  const { container } = renderWithIntl(
    <div className="flex flex-col gap-6">
      <AppearanceView {...props} />
    </div>,
  )
  assertScreenContracts(container)
  return props
}

describe('AppearanceView (S42, SCR-C-SETTINGS-APPEARANCE)', () => {
  it('shows the three colour modes with the chosen one pressed, and saves another at once', async () => {
    const user = userEvent.setup()
    const props = setup()
    const group = screen.getByRole('group', { name: 'Chủ đề' })
    expect(screen.getByRole('button', { name: 'Sáng' })).toHaveAttribute('aria-pressed', 'true')
    expect(group).toContainElement(screen.getByRole('button', { name: 'Theo máy' }))
    await user.click(screen.getByRole('button', { name: 'Tối' }))
    expect(props.onTheme).toHaveBeenCalledWith('dark', expect.anything())
  })

  it('passes the centre of the pressed mode, where the new theme grows from (WBS 14.1, view-transition.ts)', async () => {
    const user = userEvent.setup()
    const props = setup()
    const dark = screen.getByRole('button', { name: 'Tối' })
    dark.getBoundingClientRect = () => ({ left: 100, top: 40, width: 60, height: 20, right: 160, bottom: 60, x: 100, y: 40, toJSON: () => ({}) })
    await user.click(dark)
    expect(props.onTheme).toHaveBeenCalledWith('dark', { x: 130, y: 50 })
  })

  it('changes the interface text size, with a preview line from the learner’s own due count', async () => {
    const user = userEvent.setup()
    const props = setup()
    expect(screen.getByText('Xem trước cỡ chữ')).toBeInTheDocument()
    expect(screen.getByText('Hôm nay ôn 14 thẻ')).toBeInTheDocument()
    const sizes = within(screen.getByRole('group', { name: 'Cỡ chữ giao diện' })).getAllByRole('button')
    expect(sizes.map((size) => size.textContent)).toEqual(['Nhỏ', 'Mặc định', 'Lớn'])
    await user.click(screen.getByRole('button', { name: 'Lớn' }))
    expect(props.onTextSize).toHaveBeenCalledWith('lg')
  })

  it('offers the interface language named in itself', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('combobox', { name: 'Ngôn ngữ giao diện' }))
    await user.click(await screen.findByRole('option', { name: 'English' }))
    expect(props.onLocale).toHaveBeenCalledWith('en')
  })

  it('offers Korean as an interface language, named in Korean', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('combobox', { name: 'Ngôn ngữ giao diện' }))
    await user.click(await screen.findByRole('option', { name: '한국어' }))
    expect(props.onLocale).toHaveBeenCalledWith('ko')
  })

  it('hides the palette row since 24.3 (ACT-C-SETTINGS-APPEARANCE-APP-THEME): no second palette on the shadcn tokens yet', () => {
    setup()
    expect(screen.queryByRole('combobox', { name: 'Bảng màu giao diện' })).not.toBeInTheDocument()
    expect(screen.queryByText('Bảng màu giao diện')).not.toBeInTheDocument()
    expect(screen.getAllByRole('combobox')).toHaveLength(1)
  })
})
