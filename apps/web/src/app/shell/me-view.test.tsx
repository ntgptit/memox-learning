import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../tests/router'
import { assertScreenContracts } from '../../../tests/ui-contracts'

import { MeView, type MeViewProps } from './me-view'

const BASE: MeViewProps = {
  name: 'Hoa',
  email: 'hoa@example.com',
  initial: 'H',
  pictureUrl: null,
  streakLine: '15 ngày liên tiếp',
  notificationsLine: '2 thông báo mới',
  languageLine: 'Tiếng Việt',
  canTeach: false,
  isAdmin: false,
  signOut: <p>sign-out</p>,
}

describe('MeView (S39, SCR-C-MENU)', () => {
  it('says on Trợ giúp that the support team answered (ACT-C-SHELL-SUPPORT-ENTRY)', async () => {
    await renderWithRouter(<MeView {...BASE} supportUnread />)
    expect(await screen.findByRole('link', { name: /Trợ giúp/ })).toHaveTextContent('Nhắn cho đội hỗ trợ, có câu trả lời mới')
  })

  it('names who is signed in and lists the learner’s pages with their state', async () => {
    const { container } = await renderWithRouter(<MeView {...BASE} />)
    expect(await screen.findByRole('heading', { level: 1, name: 'Hoa' })).toBeInTheDocument()
    assertScreenContracts(container)
    const study = screen.getByRole('region', { name: 'Học' })
    expect(within(study).getByRole('link', { name: /Chuỗi ngày học/ })).toHaveTextContent('15 ngày liên tiếp')
    expect(within(study).getByRole('link', { name: /Lớp học/ })).toHaveAttribute('href', '/classes')
    expect(within(study).getByRole('link', { name: /Thông báo/ })).toHaveAttribute('href', '/notifications')
    expect(screen.getByRole('link', { name: /Ngôn ngữ giao diện/ })).toHaveAttribute('href', '/settings/appearance')
    expect(screen.getByText('sign-out')).toBeInTheDocument()
  })

  it('shows Giảng dạy only to a teacher and the admin site only to an admin', async () => {
    await renderWithRouter(<MeView {...BASE} />)
    await screen.findByRole('region', { name: 'Học' })
    expect(screen.queryByRole('region', { name: 'Giảng dạy' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Trang quản trị/ })).not.toBeInTheDocument()
  })

  it('adds the teaching rows and the admin site when the person may use them', async () => {
    await renderWithRouter(<MeView {...BASE} canTeach isAdmin />)
    const teach = await screen.findByRole('region', { name: 'Giảng dạy' })
    expect(within(teach).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/teach/classes', '/teach/exams'])
    expect(screen.getByRole('link', { name: /Trang quản trị/ })).toHaveAttribute('href', '/admin')
    expect(screen.getByText('Giáo viên')).toBeInTheDocument()
    expect(screen.getByText('Quản trị viên')).toBeInTheDocument()
  })

  it('shows role pill, account status tray links, due total, concise streak and sync/notifications state (M36)', async () => {
    const { unmount } = await renderWithRouter(<MeView {...BASE} dueCount={7} streakTrayLine="0 ngày" syncStatus="synced" />)
    expect(await screen.findByText('Học viên')).toBeInTheDocument()
    expect(screen.queryByText('Giáo viên')).not.toBeInTheDocument()
    const tray = screen.getByRole('region', { name: 'Tổng quan tài khoản' })
    expect(within(tray).getByRole('link', { name: /Hôm nay/ })).toHaveAttribute('href', '/study/today')
    expect(within(tray).getByText('7 thẻ cần ôn')).toBeInTheDocument()
    expect(within(tray).getByRole('link', { name: /Chuỗi ngày học/ })).toHaveAttribute('href', '/stats/streak')
    expect(within(tray).getByText('0 ngày')).toBeInTheDocument()
    expect(within(tray).getByRole('link', { name: /Thông báo/ })).toHaveAttribute('href', '/notifications')
    expect(within(tray).getByText('2 thông báo mới')).toBeInTheDocument()
    unmount()
    await renderWithRouter(<MeView {...BASE} syncStatus="offline" />)
    const offlineTray = await screen.findByRole('region', { name: 'Tổng quan tài khoản' })
    expect(within(offlineTray).getByRole('link', { name: /Đồng bộ/ })).toHaveAttribute('href', '/notifications')
    expect(within(offlineTray).getByText('Ngoại tuyến')).toBeInTheDocument()
  })
})
