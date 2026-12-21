import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { SessionMenu } from './session-menu'

const menuProps = () => ({
  game: 'recall' as const,
  hidden: false,
  onOpen: vi.fn(),
  onToggleHidden: vi.fn(),
  autoRead: true,
  onToggleAutoRead: vi.fn(),
  onCopy: vi.fn(),
  settings: { game: 'recall' as const, timerSeconds: 10 },
  onSaveSettings: vi.fn(() => Promise.resolve()),
})

describe('the ⋯ menu of a session on a phone: a bottom sheet (BR §509, like the deck menu)', () => {
  it('lists Ẩn từ, Đọc tự động, Sao chép từ, Cài đặt game and Trợ giúp, and closes before opening the settings (ACT-C-LEARN-CARD-MENU)', async () => {
    const props = menuProps()
    renderWithIntl(<SessionMenu {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    const sheet = await screen.findByRole('dialog', { name: 'Tuỳ chọn' })
    expect(props.onOpen).toHaveBeenCalled()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(within(sheet).getByRole('checkbox', { name: 'Đọc tự động' })).toBeChecked()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Ẩn từ' }))
    expect(props.onToggleHidden).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Tuỳ chọn' })).getByRole('button', { name: 'Cài đặt game' }))
    const dialog = await screen.findByRole('dialog', { name: 'Cài đặt game' })
    expect(screen.queryByRole('dialog', { name: 'Tuỳ chọn' })).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Tăng' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))
    expect(props.onSaveSettings).toHaveBeenCalledWith({ game: 'recall', timerSeconds: 11 })
  })

  it.each(['Cài đặt game', 'Trợ giúp'])('reports opening and closing %s', async (label) => {
    const onDialogOpenChange = vi.fn()
    renderWithIntl(<SessionMenu {...menuProps()} onDialogOpenChange={onDialogOpenChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Tuỳ chọn' })).getByRole('button', { name: label }))
    expect(onDialogOpenChange).toHaveBeenLastCalledWith(true)
    fireEvent.click(await screen.findByRole('button', { name: label === 'Cài đặt game' ? 'Huỷ' : 'OK' }))
    expect(onDialogOpenChange).toHaveBeenLastCalledWith(false)
  })

  it('has no Ẩn từ, Sao chép từ or settings in Ghép cặp', async () => {
    renderWithIntl(<SessionMenu {...menuProps()} game="match" hidden={null} onCopy={undefined} settings={null} autoRead={null} />)
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    const sheet = await screen.findByRole('dialog', { name: 'Tuỳ chọn' })
    expect(within(sheet).queryByRole('button', { name: 'Ẩn từ' })).not.toBeInTheDocument()
    expect(within(sheet).queryByRole('button', { name: 'Cài đặt game' })).not.toBeInTheDocument()
    expect(within(sheet).getByRole('button', { name: 'Trợ giúp' })).toBeInTheDocument()
  })
})

describe('the ⋯ menu of a session from md: a dropdown', () => {
  const matchMedia = window.matchMedia
  beforeEach(() => {
    window.matchMedia = (query: string) => ({ ...matchMedia(query), matches: query === '(min-width: 48rem)' })
  })
  afterEach(() => {
    window.matchMedia = matchMedia
  })

  it('lists the same entries as menu items and opens the settings outside the menu', async () => {
    const props = menuProps()
    renderWithIntl(<SessionMenu {...props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    const menu = await screen.findByRole('menu')
    expect(within(menu).getByRole('menuitem', { name: 'Ẩn từ' })).toBeInTheDocument()
    expect(within(menu).getByRole('menuitemcheckbox', { name: 'Đọc tự động' })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Sao chép từ' }))
    expect(props.onCopy).toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Tuỳ chọn' }))
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Cài đặt game' }))
    expect(await screen.findByRole('dialog', { name: 'Cài đặt game' })).toBeInTheDocument()
  })
})
