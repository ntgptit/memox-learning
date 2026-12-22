import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'
import { ClassError } from '../data/class-rpc'

import { JoinByLinkScreen } from './join-by-link-screen'

const rpc = vi.hoisted(() => ({ getMyDisplayName: vi.fn(), setMyDisplayName: vi.fn(), joinClassByToken: vi.fn() }))

const client = vi.hoisted(() => ({}))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('../data/class-rpc', async (original) => ({ ...(await original<typeof import('../data/class-rpc')>()), getMyDisplayName: rpc.getMyDisplayName, setMyDisplayName: rpc.setMyDisplayName }))
vi.mock('../data/invite-rpc', () => ({ joinClassByToken: rpc.joinClassByToken }))

const render = () => {
  const onJoined = vi.fn()
  const onLater = vi.fn()
  const { container } = renderWithIntl(<JoinByLinkScreen token="tok-1" onJoined={onJoined} onLater={onLater} />)
  return { container, onJoined, onLater }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('JoinByLinkScreen (S36, SCR-C-JOIN-LINK)', () => {
  it('asks the display name on a first join, checks it, saves it and joins (ST-C-JOIN-LINK-LOADED, -VALIDATION, -SUCCESS, ACT-C-JOIN-LINK-JOIN)', async () => {
    rpc.getMyDisplayName.mockResolvedValue(null)
    rpc.setMyDisplayName.mockResolvedValue('Maya')
    rpc.joinClassByToken.mockResolvedValue({ id: 'c1', name: 'Lớp Sơ cấp 2A', alreadyMember: false })
    const { onJoined } = render()
    expect(screen.getByRole('heading', { name: 'Bạn được mời vào một lớp' })).toBeInTheDocument()
    const ticketLabel = screen.getByText('Lời mời vào lớp')
    expect(ticketLabel).toBeInTheDocument()
    expect(ticketLabel.closest('[data-part="tk"]')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByText('TO')).toBeInTheDocument()
    const field = await screen.findByRole('textbox', { name: 'Tên hiển thị trong lớp' })
    await userEvent.click(screen.getByRole('button', { name: 'Vào lớp' }))
    expect(screen.getByText('Nhập tên hiển thị.')).toBeInTheDocument()
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(rpc.joinClassByToken).not.toHaveBeenCalled()
    await userEvent.type(field, '  Maya ')
    const preview = document.querySelector('[data-part="preview"]')
    expect(preview).not.toBeNull()
    expect(preview).toHaveTextContent('Maya')
    expect(screen.getByText('Giáo viên và bạn cùng lớp chỉ thấy tên hiển thị của bạn, không thấy e-mail.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Vào lớp' }))
    expect(rpc.setMyDisplayName).toHaveBeenCalledWith({}, 'Maya')
    expect(rpc.joinClassByToken).toHaveBeenCalledWith({}, 'tok-1')
    expect(onJoined).toHaveBeenCalledWith({ id: 'c1', name: 'Lớp Sơ cấp 2A', alreadyMember: false })
  })

  it('joins without a field when the learner has a name (ST-C-JOIN-LINK-HAS-NAME), and Để sau leaves (ACT-C-JOIN-LINK-LATER)', async () => {
    rpc.getMyDisplayName.mockResolvedValue('Maya')
    rpc.joinClassByToken.mockResolvedValue({ id: 'c1', name: 'Lớp Sơ cấp 2A', alreadyMember: true })
    const { container, onJoined, onLater } = render()
    expect(await screen.findByText('Bạn vào lớp với tên Maya.')).toBeInTheDocument()
    assertScreenContracts(container)
    const band = document.querySelector('[data-part="band"]')
    expect(band).toHaveClass('bg-stage', 'bg-stage-class')
    expect(band?.querySelector('[data-part="h1"]')?.parentElement).toHaveClass('max-w-3xl')
    const preview = document.querySelector('[data-part="preview"]')
    expect(preview).not.toBeNull()
    expect(preview).toHaveClass('border-b', 'border-border')
    expect(preview).not.toHaveClass('bg-surface-tint')
    expect(preview).toHaveTextContent('Maya')
    expect(screen.queryByRole('textbox')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Vào lớp' }))
    expect(rpc.setMyDisplayName).not.toHaveBeenCalled()
    expect(onJoined).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Để sau' }))
    expect(onLater).toHaveBeenCalled()
  })

  it('says one sentence for a wrong, expired or archived link, and its own for a full link or an own class (ST-C-JOIN-LINK-INVALID, -FULL)', async () => {
    rpc.getMyDisplayName.mockResolvedValue('Maya')
    rpc.joinClassByToken.mockRejectedValueOnce(new ClassError('no-class', null)).mockRejectedValueOnce(new ClassError('archived', null)).mockRejectedValueOnce(new ClassError('full', null)).mockRejectedValueOnce(new ClassError('invalid', null))
    render()
    const join = await screen.findByRole('button', { name: 'Vào lớp' })
    await userEvent.click(join)
    expect(await screen.findByText('Link này không còn dùng được. Xin giáo viên link mới hoặc mã lớp.')).toBeInTheDocument()
    await userEvent.click(join)
    expect(await screen.findByText('Link này không còn dùng được. Xin giáo viên link mới hoặc mã lớp.')).toBeInTheDocument()
    await userEvent.click(join)
    expect(await screen.findByText('Link này đã đủ người. Xin giáo viên link mới.')).toBeInTheDocument()
    await userEvent.click(join)
    expect(await screen.findByText('Bạn đang dạy lớp này nên không vào lớp với vai trò học viên được.')).toBeInTheDocument()
  })

  it('does not take a failed read of the name for "no name": no field, Thử lại reads again (ST-C-JOIN-LINK-OFFLINE; defect 2026-12-09-join-link-name-read-failure-asks-for-name)', async () => {
    rpc.getMyDisplayName.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('Maya')
    render()
    const retry = await screen.findByRole('button', { name: 'Thử lại' })
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Vào lớp' })).toBeNull()
    await userEvent.click(retry)
    expect(await screen.findByText('Bạn vào lớp với tên Maya.')).toBeInTheDocument()
  })

  it('keeps the page when the join call fails for the connection (class.join.failed)', async () => {
    rpc.getMyDisplayName.mockResolvedValue('Maya')
    rpc.joinClassByToken.mockRejectedValue(new TypeError('fetch failed'))
    const { onJoined } = render()
    await userEvent.click(await screen.findByRole('button', { name: 'Vào lớp' }))
    expect(await screen.findByText('Không vào lớp được. Kiểm tra mạng rồi thử lại.')).toBeInTheDocument()
    expect(onJoined).not.toHaveBeenCalled()
  })
})
