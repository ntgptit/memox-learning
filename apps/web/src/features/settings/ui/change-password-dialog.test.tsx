import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import type { ChangePasswordValues } from '@/features/auth'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { ChangePasswordDialog } from './change-password-dialog'

function Harness({ pending = false, errorText = null, error }: { pending?: boolean; errorText?: string | null; error?: string }) {
  const form = useForm<ChangePasswordValues>({ defaultValues: { currentPassword: '', password: '', confirmPassword: '' } })
  return <ChangePasswordDialog open onOpenChange={vi.fn()} control={form.control} submit={vi.fn()} pending={pending} errorText={errorText} fieldError={(name) => (name === 'password' ? error : undefined)} />
}

describe('ChangePasswordDialog (SCR-C-CHANGE-PASSWORD)', () => {
  it('asks the current password and the new one twice, each a password field', async () => {
    const user = userEvent.setup()
    renderWithIntl(<Harness />)
    const dialog = await screen.findByRole('dialog', { name: 'Đổi mật khẩu' })
    assertScreenContracts(dialog)
    const current = await screen.findByLabelText('Mật khẩu hiện tại')
    expect(current).toHaveAttribute('type', 'password')
    expect(current).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByLabelText('Mật khẩu mới')).toHaveAttribute('autocomplete', 'new-password')
    await user.type(screen.getByLabelText('Nhập lại mật khẩu mới'), 'x')
    expect(screen.getByLabelText('Nhập lại mật khẩu mới')).toHaveValue('x')
  })

  it('marks a field in error and shows the refusal of the server (ST-C-CHANGE-PASSWORD-INVALID, -WRONG-CURRENT)', async () => {
    renderWithIntl(<Harness error="Mật khẩu cần ít nhất 8 ký tự." errorText="Mật khẩu hiện tại không đúng." />)
    expect(await screen.findByLabelText('Mật khẩu mới')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Mật khẩu cần ít nhất 8 ký tự.')).toBeInTheDocument()
    expect(screen.getAllByRole('alert').at(-1)).toHaveTextContent('Mật khẩu hiện tại không đúng.')
  })

  it('locks the save button while saving (ST-C-CHANGE-PASSWORD-SAVING)', async () => {
    renderWithIntl(<Harness pending />)
    expect(await screen.findByRole('button', { name: 'Đang lưu…' })).toBeDisabled()
  })
})
