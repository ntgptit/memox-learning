import { zodResolver } from '@hookform/resolvers/zod'
import { screen } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { resetPasswordSchema } from '../domain/auth-forms'
import { ResetPasswordView, type ResetPasswordViewProps } from './reset-password-view'

type Props = Omit<ResetPasswordViewProps, 'control'>
const BASE: Props = { session: 'ready', pending: false, errorText: null, passwordError: undefined, confirmError: undefined, onSubmit: vi.fn() }

function Harness(props: Partial<Props>) {
  const form = useForm({ resolver: zodResolver(resetPasswordSchema), defaultValues: { password: '', confirmPassword: '' } })
  return <ResetPasswordView control={form.control} {...BASE} {...props} />
}

describe('ResetPasswordView (SCR-S-RESET)', () => {
  it('ST-S-RESET-LOADING: a status line while the recovery session is read', async () => {
    await renderWithRouter(<Harness session="loading" />)
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải…')
    expect(screen.queryByRole('heading')).toBeNull()
  })

  it('ST-S-RESET-INVALID-LINK: the message and the way to a new link', async () => {
    await renderWithRouter(<Harness session="invalid" />)
    expect(screen.getByRole('heading', { level: 1, name: 'Liên kết đã hết hạn' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Yêu cầu liên kết mới' })).toHaveAttribute('href', '/forgot-password')
  })

  it('ST-S-RESET-DEFAULT: the new password with its hint and the confirmation', async () => {
    const { container } = await renderWithRouter(<Harness />)
    assertScreenContracts(container)
    expect(screen.getByLabelText('Mật khẩu mới')).toHaveAccessibleDescription('Ít nhất 8 ký tự.')
    expect(screen.getByLabelText('Nhập lại mật khẩu')).toHaveAttribute('autocomplete', 'new-password')
  })

  it('ST-S-RESET-VALIDATION and ST-S-RESET-SUBMITTING', async () => {
    await renderWithRouter(<Harness confirmError="Mật khẩu nhập lại không khớp." pending />)
    expect(screen.getByLabelText('Nhập lại mật khẩu')).toHaveAccessibleDescription('Mật khẩu nhập lại không khớp.')
    expect(screen.getByRole('button', { name: 'Đang lưu…' })).toBeDisabled()
  })
})
