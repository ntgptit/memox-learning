import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { SupportChatView, type SupportChatViewProps } from './support-chat-view'

function props(overrides: Partial<SupportChatViewProps> = {}): SupportChatViewProps {
  return {
    status: 'ready',
    items: [
      { kind: 'time', id: 't1', label: '10 thg 12, 19:42' },
      { kind: 'team', id: 'a', text: 'Bạn cần giúp gì?', sender: 'Hà' },
      { kind: 'own', id: 'b', text: 'Mình chưa nộp được bài.', hidden: false, status: 'Đã xem', failed: false, failure: null },
    ],
    hasOlder: false,
    draft: '',
    maxLength: 2000,
    canSend: false,
    lockedReason: null,
    pushOffer: null,
    onLoadOlder: vi.fn(),
    onDraft: vi.fn(),
    onSend: vi.fn(),
    onRetry: vi.fn(),
    onDiscard: vi.fn(),
    ...overrides,
  }
}

describe('SupportChatView (S44, SCR-C-SUPPORT-CHAT)', () => {
  it('shows the conversation and sends the draft with the button or Enter (ACT-C-SUPPORT-CHAT-SEND)', async () => {
    const user = userEvent.setup()
    const p = props({ draft: 'Cảm ơn', canSend: true })
    await renderWithRouter(<SupportChatView {...p} />)
    expect(await screen.findByText('Bạn cần giúp gì?')).toBeInTheDocument()
    expect(screen.getByText('Đã xem')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gửi' }))
    expect(p.onSend).toHaveBeenCalledTimes(1)
    await user.type(screen.getByRole('textbox', { name: 'Tin nhắn cho đội hỗ trợ' }), '{Enter}')
    expect(p.onSend).toHaveBeenCalledTimes(2)
  })

  it('keeps a line break or an IME confirmation from sending the draft', async () => {
    const p = props({ draft: 'Xin chào', canSend: true })
    await renderWithRouter(<SupportChatView {...p} />)
    const input = await screen.findByRole('textbox', { name: 'Tin nhắn cho đội hỗ trợ' })
    await userEvent.type(input, '{Shift>}{Enter}{/Shift}')
    expect(p.onDraft).toHaveBeenCalledWith('Xin chào\n')
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(p.onSend).not.toHaveBeenCalled()
  })

  it('locks sending offline, says why and keeps the draft (ST-C-SUPPORT-CHAT-OFFLINE)', async () => {
    const p = props({ draft: 'Bản nháp', canSend: false, lockedReason: 'Không có kết nối. Bản nháp được giữ lại, gửi khi có mạng.' })
    await renderWithRouter(<SupportChatView {...p} />)
    expect(await screen.findByRole('button', { name: 'Gửi' })).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Tin nhắn cho đội hỗ trợ' })).toHaveValue('Bản nháp')
    expect(screen.getByRole('status')).toHaveTextContent('Không có kết nối')
  })

  it('offers retry and remove on a message that was not sent (ACT-C-SUPPORT-CHAT-RETRY, -DELETE-FAILED)', async () => {
    const user = userEvent.setup()
    const p = props({ items: [{ kind: 'own', id: 'x', text: 'Alo', hidden: false, status: 'Không gửi được', failed: true, failure: 'Chưa gửi được.' }] })
    await renderWithRouter(<SupportChatView {...p} />)
    await user.click(await screen.findByRole('button', { name: 'Thử lại' }))
    expect(p.onRetry).toHaveBeenCalledWith('x')
    await user.click(screen.getByRole('button', { name: 'Xoá' }))
    expect(p.onDiscard).toHaveBeenCalledWith('x')
  })

  it('loads older messages and shows the empty conversation (ACT-C-SUPPORT-CHAT-LOAD-OLDER, ST-C-SUPPORT-CHAT-EMPTY)', async () => {
    const user = userEvent.setup()
    const p = props({ hasOlder: true })
    const { unmount } = await renderWithRouter(<SupportChatView {...p} />)
    await user.click(await screen.findByRole('button', { name: 'Xem tin cũ hơn' }))
    expect(p.onLoadOlder).toHaveBeenCalled()
    unmount()
    await renderWithRouter(<SupportChatView {...props({ items: [] })} />)
    expect(await screen.findByText('Nhắn cho đội hỗ trợ')).toBeInTheDocument()
  })

  it('is one screen tall: the thread scrolls inside the data-fill-page page and the composer sits after it, outside the scroll (defect 2026-12-08-support-chat-mobile-composer-offscreen)', async () => {
    const { container } = await renderWithRouter(<SupportChatView {...props()} />)
    await screen.findByText('Bạn cần giúp gì?')
    const page = container.querySelector('[data-fill-page]')
    const thread = page?.querySelector('[data-part="thread"]')
    const composer = page?.querySelector('[data-part="composer"]')
    if (!page || !thread || !composer) throw new Error('the chat page, its thread or its composer is missing')
    expect(thread).toHaveClass('min-h-0', 'flex-1', 'overflow-y-auto')
    expect(thread.contains(composer)).toBe(false)
    expect(composer.parentElement).toBe(page)
    expect(thread.compareDocumentPosition(composer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(thread.firstElementChild).toHaveClass('mt-auto')
    expect(thread).not.toHaveClass('justify-end')
    assertScreenContracts(container)
  })

  it('lets a keyboard reach and scroll the thread: a named region in the tab order', async () => {
    const { container } = await renderWithRouter(<SupportChatView {...props()} />)
    await screen.findByText('Bạn cần giúp gì?')
    const thread = container.querySelector('[data-part="thread"]')
    expect(thread).toHaveAttribute('tabindex', '0')
    expect(screen.getByRole('region', { name: 'Tin nhắn với đội hỗ trợ' })).toBe(thread)
  })

  it('prefills starter prompts in an empty thread and displays remaining characters near the limit (M36)', async () => {
    const user = userEvent.setup()
    const onDraft = vi.fn()
    const { unmount } = await renderWithRouter(<SupportChatView {...props({ items: [], onDraft })} />)
    await user.click(await screen.findByRole('button', { name: 'Mình cần hỗ trợ đồng bộ dữ liệu' }))
    expect(onDraft).toHaveBeenCalledWith('Mình cần hỗ trợ đồng bộ dữ liệu')
    unmount()
    await renderWithRouter(<SupportChatView {...props({ draft: 'a'.repeat(85), maxLength: 100, canSend: true })} />)
    expect(await screen.findByText('Còn 15 ký tự')).toBeInTheDocument()
  })
})
