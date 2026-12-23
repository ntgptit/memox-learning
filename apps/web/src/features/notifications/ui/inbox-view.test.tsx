import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { InboxView, type InboxViewProps } from './inbox-view'

const row = (id: string, overrides: Partial<InboxViewProps['sections'][number]['rows'][number]> = {}) => ({ id, category: 'class', title: `Tin ${id}`, when: '10 phút trước', unread: false, waiting: false, ...overrides })

function props(overrides: Partial<InboxViewProps> = {}): InboxViewProps {
  return {
    status: 'ready',
    online: true,
    syncProblem: null,
    sections: [
      { id: 'waiting', rows: [row('a', { waiting: true, unread: true })] },
      { id: 'unread', rows: [row('b', { unread: true, category: 'story' })] },
      { id: 'earlier', rows: [row('c')] },
    ],
    categories: ['class', 'story'],
    category: null,
    hasUnread: true,
    gone: false,
    onCategory: vi.fn(),
    onOpen: vi.fn(),
    onReadAll: vi.fn(),
    onCloseGone: vi.fn(),
    ...overrides,
  }
}

describe('InboxView (S40, SCR-C-NOTIFICATIONS)', () => {
  it('lists the rows in three sections, the waiting one first, and opens a row (ACT-C-NOTIFICATIONS-OPEN)', async () => {
    const user = userEvent.setup()
    const p = props()
    const { container } = await renderWithRouter(<InboxView {...p} />)
    const waiting = await screen.findByRole('region', { name: 'Cần xử lý' })
    assertScreenContracts(container)
    expect(within(waiting).getByRole('button', { name: /Tin a, Chưa đọc/ })).toHaveTextContent('Cần xử lý')
    expect(screen.getByRole('region', { name: 'Trước đó' })).toHaveTextContent('Tin c')
    await user.click(screen.getByRole('button', { name: /Tin b/ }))
    expect(p.onOpen).toHaveBeenCalledWith('b')
  })

  it('marks all read and filters by group (ACT-C-NOTIFICATIONS-READ-ALL, -FILTER)', async () => {
    const user = userEvent.setup()
    const p = props()
    await renderWithRouter(<InboxView {...p} />)
    await user.click(await screen.findByRole('button', { name: 'Đánh dấu tất cả đã đọc' }))
    expect(p.onReadAll).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Truyện' }))
    expect(p.onCategory).toHaveBeenCalledWith('story')
    expect(screen.getByRole('link', { name: 'Cài đặt thông báo' })).toHaveAttribute('href', '/settings/notifications')
  })

  it('keeps the band actions only as wide as their buttons from the tablet width, so the title column keeps its room', async () => {
    await renderWithRouter(<InboxView {...props()} />)
    const actions = (await screen.findByRole('button', { name: 'Đánh dấu tất cả đã đọc' })).closest('[data-slot="action-group"]')
    expect(actions).toHaveClass('shrink-0', 'md:w-auto')
  })

  it('shows the empty, filtered-empty, error and offline states', async () => {
    const empty = props({ sections: [{ id: 'waiting', rows: [] }, { id: 'unread', rows: [] }, { id: 'earlier', rows: [] }], hasUnread: false, categories: [] })
    const { unmount } = await renderWithRouter(<InboxView {...empty} />)
    expect(await screen.findByText('Chưa có thông báo')).toBeInTheDocument()
    unmount()
    const filtered = await renderWithRouter(<InboxView {...empty} category="story" online={false} />)
    expect(await screen.findByText('Không có thông báo nào trong nhóm này')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Đang xem dữ liệu trên máy')
    filtered.unmount()
    await renderWithRouter(<InboxView {...props({ status: 'error' })} />)
    expect(await screen.findByText('Chưa đọc được thông báo')).toBeInTheDocument()
  })

  it('says when the source of a notification is gone (ST-C-NOTIFICATIONS-GONE)', async () => {
    const user = userEvent.setup()
    const p = props({ gone: true })
    await renderWithRouter(<InboxView {...p} />)
    const dialog = await screen.findByRole('dialog', { name: 'Nội dung không còn' })
    assertScreenContracts(dialog)
    await user.click(within(dialog).getByRole('button', { name: 'Đóng' }))
    expect(p.onCloseGone).toHaveBeenCalled()
  })

  it('toggles unread-only filter, keeps category accessible name with unread count badge, and resets filtered empty state (M36)', async () => {
    const user = userEvent.setup()
    const onUnreadOnly = vi.fn()
    const onCategory = vi.fn()
    const p = props({ unreadBy: { class: 1, story: 2 }, unreadCount: 3, unreadOnly: false, onUnreadOnly, onCategory })
    const { unmount } = await renderWithRouter(<InboxView {...p} />)
    expect(await screen.findByText('3 thông báo chưa đọc')).toBeInTheDocument()
    const storyChip = screen.getByRole('button', { name: 'Truyện' })
    expect(storyChip).toHaveTextContent('2')
    await user.click(storyChip)
    expect(onCategory).toHaveBeenCalledWith('story')
    const unreadButtons = screen.getAllByRole('button', { name: 'Chỉ chưa đọc' })
    expect(unreadButtons[0]).toHaveAttribute('aria-pressed', 'false')
    await user.click(unreadButtons[0]!)
    expect(onUnreadOnly).toHaveBeenCalledWith(true)
    unmount()
    const emptyFiltered = props({
      sections: [{ id: 'waiting', rows: [] }, { id: 'unread', rows: [] }, { id: 'earlier', rows: [] }],
      category: 'story',
      unreadOnly: true,
      onCategory,
      onUnreadOnly,
    })
    await renderWithRouter(<InboxView {...emptyFiltered} />)
    expect(await screen.findByText('Thử bỏ lọc để xem lại các thông báo khác.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Xem tất cả' }))
    expect(onCategory).toHaveBeenCalledWith(null)
    expect(onUnreadOnly).toHaveBeenCalledWith(false)
  })
})
