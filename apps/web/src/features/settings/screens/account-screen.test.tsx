import { act, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderWithIntl } from '../../../../tests/render'

import { AccountScreen } from './account-screen'
import { type SettingsData } from './use-settings-data'
import { AccountView } from '../ui/account-view'
import { ProfileDialog } from '../ui/profile-dialog'
import { ChangePasswordDialog } from '../ui/change-password-dialog'

vi.mock('../ui/account-view', () => ({ AccountView: vi.fn(() => null) }))
vi.mock('../ui/profile-dialog', () => ({ ProfileDialog: vi.fn(() => null) }))
vi.mock('../ui/change-password-dialog', () => ({ ChangePasswordDialog: vi.fn(() => null) }))
vi.mock('@/features/auth', () => ({ useAuth: () => ({ service: {} }) }))
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
vi.mock('@/shared/hooks/use-toast', () => ({ useToast: () => ({ add: toast }) }))
vi.mock('../data/profile-rpc', () => ({ readMyProfile: () => read(), saveMyProfile: (...args: unknown[]) => save(...args) }))
vi.mock('../data/avatar-rpc', () => ({ readMyAvatarId: () => avatarId(), readAvatarUrl: async () => 'picture', replaceMyAvatar: (...args: unknown[]) => replace(...args), removeMyAvatar: () => remove() }))
vi.mock('@/shared/lib/avatar-image', () => ({ prepareAvatar: () => prepare() }))
vi.mock('./use-change-password-form', () => ({ useChangePasswordForm: ({ onSaved }: { onSaved: () => void }) => ({ submit: onSaved }) }))

const account = () => vi.mocked(AccountView).mock.calls.at(-1)![0]
const profile = () => vi.mocked(ProfileDialog).mock.calls.at(-1)![0]
const password = () => vi.mocked(ChangePasswordDialog).mock.calls.at(-1)![0]

const read = vi.fn()
const save = vi.fn()
const toast = vi.fn()
const avatarId = vi.fn()
const prepare = vi.fn()
const replace = vi.fn()
const remove = vi.fn()
let client: object | null = {}
const database = { getAll: async () => [{ id: 1, name: 'English', kind: 'language', code: 'en', is_active: 1 }] }
const show = (email: string | null) => <AccountScreen data={{ email, database: email ? database : null } as unknown as SettingsData} signOut={null} />
const initial = { displayName: 'Mai', nativeLanguageId: 1, learningGoal: 'travel' }

it('falls back to the account name when the profile is unavailable', async () => {
  const { rerender } = renderWithIntl(show(null))
  expect(account()).toMatchObject({ name: '', canChangePassword: false })
  client = null
  rerender(show('learner@example.test'))
  expect(account()).toMatchObject({ name: 'learner', canEditProfile: false })
  client = {}
  read.mockRejectedValueOnce(new Error())
  avatarId.mockRejectedValueOnce(new Error())
  rerender(show(null))
  await act(async () => rerender(show('student@example.test')))
  expect(account().canEditProfile).toBe(false)
})

it('retains a failed profile draft and updates the display after a successful retry', async () => {
  toast.mockClear()
  read.mockResolvedValue(initial)
  avatarId.mockResolvedValue(null)
  save.mockRejectedValueOnce(new Error()).mockResolvedValue({ displayName: ' ', nativeLanguageId: null, learningGoal: null })
  renderWithIntl(show('learner@example.test'))
  await waitFor(() => expect(account().name).toBe('Mai'))
  act(account().onEditProfile)
  expect(profile().languages).toMatchObject([{ value: '1' }])
  await act(async () => { profile().submit() })
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'error' }))
  await act(async () => { profile().submit() })
  expect(account().name).toBe('learner')
  expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'success' }))
  act(account().onChangePassword)
  act(() => password().submit())
  expect(toast).toHaveBeenCalledTimes(3)
})

it('handles invalid pictures, replacement and removal failures without losing the existing picture', async () => {
  toast.mockClear()
  avatarId.mockResolvedValue('id')
  read.mockResolvedValue(initial)
  renderWithIntl(show('learner@example.test'))
  await waitFor(() => expect(account().pictureUrl).toBe('picture'))
  act(account().onEditProfile)
  const file = new File(['test'], 'pic.png')
  prepare.mockResolvedValueOnce({ refusal: 'type' }).mockResolvedValue({ file })
  replace.mockRejectedValueOnce(new Error()).mockResolvedValue(undefined)
  remove.mockRejectedValueOnce(new Error()).mockResolvedValue(undefined)
  for (const failed of [true, true, false]) {
    await act(async () => { profile().picture.onChoose(file) })
    expect(Boolean(profile().picture.problem)).toBe(failed)
  }
  expect(replace).toHaveBeenCalledTimes(2)
  await act(async () => { profile().picture.onRemove() })
  expect(account().pictureUrl).toBe('picture')
  await act(async () => { profile().picture.onRemove() })
  expect(account().pictureUrl).toBeNull()
})
