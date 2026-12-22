import { zodResolver } from '@hookform/resolvers/zod'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { forgotPasswordSchema } from '../domain/auth-forms'
import { ForgotPasswordView, type ForgotPasswordViewProps } from './forgot-password-view'

type Props = Omit<ForgotPasswordViewProps, 'control'>
const BASE: Props = {
  unavailable: false,
  pending: false,
  lockout: { locked: false, secondsLeft: 0, total: null },
  errorText: null,
  emailError: undefined,
  sentTo: null,
  resent: 0,
  secondsLeft: 0,
  onSubmit: vi.fn(),
  onResend: vi.fn(),
  onUseDifferentEmail: vi.fn(),
}

function Harness(props: Partial<Props>) {
  const form = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } })
  return <ForgotPasswordView control={form.control} {...BASE} {...props} />
}

describe('ForgotPasswordView (SCR-S-FORGOT)', () => {
  it('ST-S-FORGOT-DEFAULT: the back link above the title, the e-mail, one primary button and the note on what happens after', async () => {
    const { container } = await renderWithRouter(<Harness />)
    assertScreenContracts(container)
    const back = screen.getByRole('link', { name: 'Quay lại đăng nhập' })
    expect(back).toHaveAttribute('href', '/login')
    expect(back.compareDocumentPosition(screen.getByRole('heading', { level: 1, name: 'Quên mật khẩu' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Gửi liên kết' })).toHaveAttribute('type', 'submit')
    expect(screen.getByRole('note')).toHaveTextContent('không cho biết email có tồn tại hay không')
  })

  it('ST-S-FORGOT-VALIDATION, ST-S-FORGOT-SUBMITTING, ST-S-FORGOT-LOCKOUT', async () => {
    await renderWithRouter(<Harness emailError="Email không hợp lệ." pending lockout={{ locked: true, secondsLeft: 30, total: 30 }} />)
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('button', { name: 'Đang gửi…' })).toBeDisabled()
    expect(screen.getByText('Thử lại sau 0:30')).toBeInTheDocument()
  })

  it('ST-S-FORGOT-SENT: the spam hint, resend after the countdown, and a different e-mail', async () => {
    const onResend = vi.fn()
    const onUseDifferentEmail = vi.fn()
    const user = userEvent.setup()
    await renderWithRouter(<Harness sentTo="ban@example.com" secondsLeft={42} onResend={onResend} onUseDifferentEmail={onUseDifferentEmail} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Đã gửi hướng dẫn' })).toBeInTheDocument()
    expect(screen.getByText('Không thấy email? Hãy xem thư mục Spam hoặc Quảng cáo.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Gửi lại sau 42 giây' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Dùng email khác' }))
    expect(onUseDifferentEmail).toHaveBeenCalledOnce()
  })

  it('resends once the wait is over and says so', async () => {
    const onResend = vi.fn()
    const user = userEvent.setup()
    await renderWithRouter(<Harness sentTo="ban@example.com" resent={1} onResend={onResend} />)
    expect(screen.getByRole('status')).toHaveTextContent('Đã gửi lại email.')
    await user.click(screen.getByRole('button', { name: 'Gửi lại email' }))
    expect(onResend).toHaveBeenCalledOnce()
  })
})
