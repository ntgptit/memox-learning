import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it, vi } from 'vitest'

import { DEFAULT_LOCALE, MESSAGES } from '@/l10n/messages'

import { useChangePasswordForm } from './use-change-password-form'

function wrapper({ children }: { children: ReactNode }) {
  return (
    <IntlProvider locale={DEFAULT_LOCALE} messages={MESSAGES[DEFAULT_LOCALE]}>
      {children}
    </IntlProvider>
  )
}

function setup(changePassword: (email: string, current: string, next: string) => Promise<void>) {
  const onSaved = vi.fn()
  const hook = renderHook(() => useChangePasswordForm({ service: { changePassword }, email: 'hoa@example.com', onSaved }), { wrapper })
  return { hook, onSaved }
}

async function fill(hook: ReturnType<typeof setup>['hook'], values: { currentPassword: string; password: string; confirmPassword: string }) {
  act(() => {
    for (const [name, value] of Object.entries(values)) hook.result.current.setValue(name as keyof typeof values, value)
  })
  await act(async () => {
    await hook.result.current.submit()
  })
}

describe('useChangePasswordForm (SCR-C-CHANGE-PASSWORD)', () => {
  it('saves a new password after the current one, then closes (ACT-C-CHANGE-PASSWORD-SAVE, ST-C-CHANGE-PASSWORD-SUCCESS)', async () => {
    const changePassword = vi.fn(async () => {})
    const { hook, onSaved } = setup(changePassword)
    await fill(hook, { currentPassword: 'old-password', password: 'new-password-1', confirmPassword: 'new-password-1' })
    expect(changePassword).toHaveBeenCalledWith('hoa@example.com', 'old-password', 'new-password-1')
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('refuses a short new password and a confirmation that differs before sending (ST-C-CHANGE-PASSWORD-INVALID)', async () => {
    const changePassword = vi.fn(async () => {})
    const { hook } = setup(changePassword)
    await fill(hook, { currentPassword: 'old-password', password: 'short', confirmPassword: 'other' })
    expect(changePassword).not.toHaveBeenCalled()
    expect(hook.result.current.fieldError('password')).toBe('Mật khẩu cần ít nhất 8 ký tự.')
  })

  it('says the current password is wrong and stays open (ST-C-CHANGE-PASSWORD-WRONG-CURRENT)', async () => {
    const wrong = Object.assign(new Error('The current password is wrong'), { code: 'current_password_invalid' })
    const { hook, onSaved } = setup(async () => {
      throw wrong
    })
    await fill(hook, { currentPassword: 'bad-password', password: 'new-password-1', confirmPassword: 'new-password-1' })
    await waitFor(() => expect(hook.result.current.errorText).toBe('Mật khẩu hiện tại không đúng.'))
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('cannot send without the sign-in service (ST-C-SETTINGS-ACCOUNT-PASSWORD-UNAVAILABLE)', async () => {
    const onSaved = vi.fn()
    const hook = renderHook(() => useChangePasswordForm({ service: null, email: 'hoa@example.com', onSaved }), { wrapper })
    await act(async () => {
      hook.result.current.setValue('currentPassword', 'old-password')
      hook.result.current.setValue('password', 'new-password-1')
      hook.result.current.setValue('confirmPassword', 'new-password-1')
      await hook.result.current.submit()
    })
    expect(hook.result.current.errorText).toBe('Chưa thể kết nối máy chủ đăng nhập.')
    expect(onSaved).not.toHaveBeenCalled()
  })
})
