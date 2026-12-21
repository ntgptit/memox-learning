import { ClassError } from '../data/class-rpc'
import { useInviteLinks } from './use-invite-links'
import { useTeachingAccess } from './use-teaching-access'
import { useJoinClassForm } from './use-join-class-form'
import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

const toast = vi.fn()
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toast }) }))
vi.mock('@/shared/hooks/use-t', () => ({ useT: () => (key: string) => key }))
const run = async (action: () => unknown) => act(async () => { await action() })

let client: object | null = {}
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
const copy = vi.fn()
const create = vi.fn()
const revoke = vi.fn()
const list = vi.fn()
const getName = vi.fn()
const setName = vi.fn()
const join = vi.fn()
const capabilities = vi.fn()
let auth = { status: 'loading', session: { user: { id: 'teacher' } } }
vi.mock('@/features/auth', () => ({ useAuth: () => ({ state: auth }) }))
vi.mock('@/shared/hooks/use-clipboard', () => ({ useClipboard: () => ({ copy, isCopied: true }) }))
vi.mock('../data/invite-rpc', async original => ({
  ...await original<typeof import('../data/invite-rpc')>(),
  listInviteLinks: (...args: unknown[]) => list(...args),
  createInviteLink: (...args: unknown[]) => create(...args),
  revokeInviteLink: (...args: unknown[]) => revoke(...args),
}))
vi.mock('../data/class-rpc', async original => ({
  ...await original<typeof import('../data/class-rpc')>(),
  getMyDisplayName: () => getName(),
  setMyDisplayName: (...args: unknown[]) => setName(...args),
  joinClassByCode: (...args: unknown[]) => join(...args),
  listMyCapabilities: () => capabilities(),
}))

it('filters expired invites, copies the token and clears it on revocation or class switch', async () => {
  const link = { id: 'i', token: 'a/b', revokedAt: null, expiresAt: null, maxUses: null }
  create.mockResolvedValue(link)
  list.mockRejectedValueOnce(new Error()).mockResolvedValue([link, { ...link, revokedAt: 'yesterday' }])
  copy.mockResolvedValueOnce(true).mockResolvedValue(false)
  revoke.mockResolvedValue(undefined)
  const { result, rerender } = renderHook(({ id }: { id: string | null }) => useInviteLinks(id), { initialProps: { id: null as string | null } })
  result.current.create()
  expect(create).not.toHaveBeenCalled()
  rerender({ id: 'c' })
  await waitFor(() => expect(result.current.status).toBe('error'))
  await run(result.current.retry)
  expect(result.current.links).toEqual([link])
  await run(result.current.create)
  expect(create).toHaveBeenCalledWith(client, 'c', 7, null)
  expect(copy).toHaveBeenCalledWith(window.location.origin + '/join/a%2Fb')
  expect(result.current.copiedId).toBe('i')
  await run(result.current.created!.copy)
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'error' }))
  const first = result.current.links[0]!
  await run(() => result.current.revoke({ ...first, id: 'another' }))
  expect(result.current.created?.id).toBe('i')
  await run(() => result.current.revoke(first))
  expect(result.current.created).toBeNull()
  act(() => { result.current.setLimit('10'); result.current.setDays('1') })
  await run(result.current.create)
  expect(create).toHaveBeenLastCalledWith(client, 'c', 1, 10)
  await run(() => rerender({ id: 'other' }))
  expect(result.current).toMatchObject({ days: '7', limit: 'none', created: null })
  for (const error of [new ClassError('archived', null), new ClassError('not-allowed', null), new Error()]) {
    create.mockRejectedValueOnce(error)
    await run(result.current.create)
    expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'error', priority: 'high' }))
  }
  client = null
  result.current.revoke(first)
  result.current.create()
  expect(revoke).toHaveBeenCalledTimes(2)
  client = {}
})

it('normalizes codes, validates required names and recovers from join errors', async () => {
  const onJoined = vi.fn()
  getName.mockRejectedValueOnce(new Error()).mockResolvedValue('Mai')
  setName.mockResolvedValue('Mai')
  const { result, rerender } = renderHook(open => useJoinClassForm({ open, onJoined }), { initialProps: false })
  expect(await result.current.join()).toBe(false)
  await run(() => rerender(true))
  expect(result.current.needsName).toBe(true)
  act(() => result.current.setCode('abcd 1234'))
  expect(result.current.code).toBe('ABCD1234')
  for (const [name, error] of [[' ', 'nameEmpty'], ['a'.repeat(100), 'nameTooLong']] as const) {
    act(() => result.current.setName(name))
    await run(result.current.join)
    expect(result.current.nameError).toBe('class.join.' + error)
  }
  act(() => result.current.setName(' Mai '))
  join.mockRejectedValueOnce(new ClassError('no-class', null)).mockRejectedValueOnce(new ClassError('needs-name', null))
    .mockRejectedValueOnce(new ClassError('invalid', null)).mockRejectedValueOnce(new Error()).mockResolvedValue({ id: 'c' })
  await run(result.current.join)
  expect(setName).toHaveBeenCalledWith(client, 'Mai')
  expect(result.current.codeError).toBe('class.join.wrongCode')
  await run(result.current.join)
  expect(result.current.needsName).toBe(true)
  for (const error of ['ownClass', 'failed']) {
    await run(result.current.join)
    expect(result.current.formError).toBe('class.join.' + error)
  }
  await run(result.current.join)
  expect(onJoined).toHaveBeenCalledWith({ id: 'c' })
  rerender(false)
  await run(() => rerender(true))
  expect(result.current).toMatchObject({ code: '', name: '', needsName: false })
})

it('uses access hints only for the current account until capabilities arrive', async () => {
  const { result, rerender } = renderHook(() => useTeachingAccess())
  expect(result.current.status).toBe('loading')
  auth = { ...auth, status: 'signedOut' }
  rerender()
  expect(result.current).toMatchObject({ canTeach: false, fresh: true })
  auth = { ...auth, status: 'signedIn' }
  localStorage.setItem('studybloom.canTeach.teacher', 'false')
  capabilities.mockResolvedValueOnce([{ capability: 'class.create' }]).mockRejectedValue(new Error())
  rerender()
  expect(result.current).toMatchObject({ canTeach: false, fresh: false })
  await waitFor(() => expect(result.current).toMatchObject({ canTeach: true, fresh: true }))
  auth = { ...auth, session: { user: { id: 'student' } } }
  rerender()
  expect(result.current.status).toBe('loading')
  await waitFor(() => expect(result.current).toMatchObject({ canTeach: false }))
  auth = { ...auth, session: { user: { id: 'teacher' } } }
  await run(rerender)
  expect(result.current).toMatchObject({ canTeach: true })
  localStorage.removeItem('studybloom.canTeach.teacher')
})
