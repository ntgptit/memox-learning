import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { FIRST_TOPIC, HELP_TOPICS } from '../domain/help-topics'

import { HelpView } from './help-view'

describe('HelpView (S43, SCR-C-HELP)', () => {
  it('opens the first topic and opens another in place', async () => {
    const user = userEvent.setup()
    const { container } = await renderWithRouter(<HelpView topics={HELP_TOPICS} firstTopic={FIRST_TOPIC} chatEnabled />)
    const first = await screen.findByRole('button', { name: 'Học thẻ mới' })
    assertScreenContracts(container)
    expect(first).toHaveAttribute('aria-expanded', 'true')
    const offline = screen.getByRole('button', { name: 'Dùng khi không có mạng' })
    expect(offline).toHaveAttribute('aria-expanded', 'false')
    await user.click(offline)
    expect(offline).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/lưu ngay trên máy/)).toBeInTheDocument()
  })

  it('leads to the support chat while it is switched on (ACT-C-HELP-SUPPORT-LINK)', async () => {
    const { unmount } = await renderWithRouter(<HelpView topics={HELP_TOPICS} firstTopic={FIRST_TOPIC} chatEnabled />)
    expect(await screen.findByRole('link', { name: 'Chat với hỗ trợ' })).toHaveAttribute('href', '/help/chat')
    unmount()
    await renderWithRouter(<HelpView topics={HELP_TOPICS} firstTopic={FIRST_TOPIC} chatEnabled={false} />)
    await screen.findByRole('heading', { level: 1, name: 'Trợ giúp' })
    expect(screen.queryByRole('link', { name: 'Chat với hỗ trợ' })).not.toBeInTheDocument()
    expect(screen.getByText('Học mọi lúc, đồng bộ sau')).toBeInTheDocument()
  })

  it('filters topics by search query, resets empty state, and links related settings (M36)', async () => {
    const user = userEvent.setup()
    await renderWithRouter(<HelpView topics={HELP_TOPICS} firstTopic={FIRST_TOPIC} chatEnabled />)
    const search = await screen.findByRole('textbox', { name: 'Tìm chủ đề trợ giúp' })
    await user.type(search, 'dang xuat')
    expect(screen.getByRole('button', { name: 'Đăng xuất' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.queryByRole('button', { name: 'Học thẻ mới' })).not.toBeInTheDocument()
    await user.clear(search)
    await user.type(search, 'khong-ton-tai')
    expect(screen.getByText('Không tìm thấy chủ đề phù hợp')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Xoá tìm kiếm' }))
    expect(screen.getByRole('button', { name: 'Học thẻ mới' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Học mới' })).toHaveAttribute('href', '/settings/learning')
    expect(screen.getByRole('link', { name: 'Ôn tập và hộp nhớ' })).toHaveAttribute('href', '/settings/review')
    expect(screen.getByRole('link', { name: 'Thông báo' })).toHaveAttribute('href', '/settings/notifications')
  })
})
