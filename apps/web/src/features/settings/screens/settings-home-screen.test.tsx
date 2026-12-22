import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useAppearanceStore } from '@/shared/stores/appearance-store'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { SettingsHomeScreen } from './settings-home-screen'

type Status = { read: { status: string; data?: Record<string, unknown> }; permission: string }
type PrefRead = { status: 'loading' } | { status: 'ready'; data: Record<string, unknown> }
const reminders = vi.hoisted(() => ({ status: { read: { status: 'loading' }, permission: 'unknown' } as Status }))
const preferences = vi.hoisted(() => ({ read: { status: 'loading' } as PrefRead }))

vi.mock('@/features/preferences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/preferences')>()),
  useReminderStatus: () => reminders.status,
  usePreferenceValues: () => preferences.read,
}))

vi.mock('@/features/auth', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/auth')>()),
  useAuth: () => ({ state: { status: 'signedIn', session: { user: { id: 'learner-1', email: 'hoa@example.com' } } } }),
}))

afterEach(() => {
  reminders.status = { read: { status: 'loading' }, permission: 'unknown' }
  preferences.read = { status: 'loading' }
  useAppearanceStore.setState({ theme: 'system', textSize: 'md' })
})

describe('SettingsHomeScreen (S41, SCR-C-SETTINGS)', () => {
  it('lists the ten groups in two labelled boxes, each opening its own page', async () => {
    const { container } = await renderWithRouter(<SettingsHomeScreen nativeApp />)
    const study = await screen.findByRole('region', { name: 'Học và ôn' })
    assertScreenContracts(container)
    const app = screen.getByRole('region', { name: 'Ứng dụng' })
    const names = (region: HTMLElement) => within(region).getAllByRole('link').map((link) => link.querySelector('[data-slot="settings-row-text"] span')?.textContent)
    expect(names(study)).toEqual(['Học mới', 'Ôn tập và hộp nhớ', 'Luyện tập và game', 'Nhắc học', 'Bàn phím', 'Âm thanh', 'Thẻ'])
    expect(names(app)).toEqual(['Giao diện', 'Thông báo', 'Tài khoản'])
    expect(within(study).getByText('7 mục')).toBeInTheDocument()
    expect(within(app).getByText('3 mục')).toBeInTheDocument()
    expect(within(app).getByRole('link', { name: /Giao diện/ })).toHaveAttribute('href', '/settings/appearance')
  })

  it('names the signed-in e-mail on the account row', async () => {
    await renderWithRouter(<SettingsHomeScreen nativeApp />)
    expect(await screen.findByRole('link', { name: /Tài khoản/ })).toHaveTextContent('hoa@example.com')
  })

  it('keeps the reminders row on the web, not a link, saying it lives in the phone app', async () => {
    await renderWithRouter(<SettingsHomeScreen nativeApp={false} />)
    const study = await screen.findByRole('region', { name: 'Học và ôn' })
    expect(within(study).queryByRole('link', { name: /Nhắc học/ })).not.toBeInTheDocument()
    expect(within(study).getByText('Nhắc học').closest('li')).toHaveTextContent('Chỉ có trên app điện thoại')
    expect(within(study).getAllByRole('link')).toHaveLength(6)
  })

  it('filters groups across clusters with diacritic-insensitive search and resets from the empty state', async () => {
    const user = userEvent.setup()
    await renderWithRouter(<SettingsHomeScreen nativeApp />)
    const search = await screen.findByRole('textbox', { name: 'Tìm mục cài đặt' })
    await user.type(search, 'giong doc')
    const study = screen.getByRole('region', { name: 'Học và ôn' })
    expect(within(study).getAllByRole('link')).toHaveLength(1)
    expect(within(study).getByRole('link', { name: /Âm thanh/ })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Ứng dụng' })).not.toBeInTheDocument()
    await user.clear(search)
    await user.type(search, 'khong-ton-tai-xyz')
    expect(screen.getByText('Không tìm thấy mục cài đặt nào')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Xoá tìm kiếm' })[1]!)
    expect(screen.getByRole('region', { name: 'Học và ôn' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Ứng dụng' })).toBeInTheDocument()
  })

  it('shows live preference and appearance summaries without blocking while loading', async () => {
    useAppearanceStore.setState({ theme: 'dark', textSize: 'lg' })
    preferences.read = {
      status: 'ready',
      data: {
        'srs.repeat_order': 'descending',
        'game.single.selection_mode': 'blitz',
        'game.recall.timer_seconds': 15,
        'input.keyboard.mode': 'custom',
        'speech.rate': 1.25,
        'speech.auto_read': true,
        'card.duplicates.check': true,
      },
    }
    await renderWithRouter(<SettingsHomeScreen nativeApp />)
    expect(await screen.findByRole('link', { name: /Giao diện/ })).toHaveTextContent('Tối · Lớn')
    expect(screen.getByRole('link', { name: /Ôn tập và hộp nhớ/ })).toHaveTextContent('Hộp cao trước')
    expect(screen.getByRole('link', { name: /Luyện tập và game/ })).toHaveTextContent('Blitz · 15 giây')
    expect(screen.getByRole('link', { name: /Bàn phím/ })).toHaveTextContent('Bàn phím MemoX')
    expect(screen.getByRole('link', { name: /Âm thanh/ })).toHaveTextContent('x1,25 · Tự đọc từ vựng')
  })

  describe('the reminders line (ST-C-SETTINGS-REMINDERS-STATUS)', () => {
    const line = async (status: Status) => {
      reminders.status = status
      await renderWithRouter(<SettingsHomeScreen nativeApp />)
      return (await screen.findByRole('link', { name: /Nhắc học/ })).textContent
    }
    const ready = (enabled: boolean, windows: { start: string; end: string }[]) => ({ status: 'ready', data: { 'reminder.enabled': enabled, 'reminder.windows': windows } })

    it('says off', async () => {
      expect(await line({ read: ready(false, [{ start: '19:00', end: '21:00' }]), permission: 'granted' })).toContain('Tắt')
    })
    it('names the one window', async () => {
      expect(await line({ read: ready(true, [{ start: '19:00', end: '21:00' }]), permission: 'granted' })).toContain('Bật · 19:00–21:00')
    })
    it('counts several windows', async () => {
      expect(await line({ read: ready(true, [{ start: '07:00', end: '08:00' }, { start: '19:00', end: '21:00' }]), permission: 'granted' })).toContain('Bật · 2 khung giờ')
    })
    it('says the phone refused notifications, whatever the setting', async () => {
      expect(await line({ read: ready(true, [{ start: '19:00', end: '21:00' }]), permission: 'denied' })).toContain('Thông báo đang tắt trong máy')
    })
  })
})
