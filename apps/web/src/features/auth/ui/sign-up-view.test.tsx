import { zodResolver } from '@hookform/resolvers/zod'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { signUpOtpSchema, signUpSchema } from '../domain/auth-forms'
import { SignUpView, type SignUpViewProps } from './sign-up-view'

type Props = Omit<SignUpViewProps, 'control' | 'otpControl'>
const BASE: Props = {
  next: '/study',
  unavailable: false,
  pending: false,
  lockout: { locked: false, secondsLeft: 0, total: null },
  errorText: null,
  emailError: undefined,
  passwordError: undefined,
  confirmationSentTo: null,
  onUseDifferentEmail: vi.fn(),
  onSubmit: vi.fn(),
  google: { pending: false, onStart: vi.fn() },
}

function Harness(props: Partial<Props>) {
  const form = useForm({ resolver: zodResolver(signUpSchema), defaultValues: { email: '', password: '' } })
  const otpForm = useForm({ resolver: zodResolver(signUpOtpSchema), defaultValues: { token: '' } })
  return <SignUpView control={form.control} otpControl={otpForm.control} {...BASE} {...props} />
}

describe('SignUpView (SCR-S-REGISTER)', () => {
  it('ST-S-REGISTER-DEFAULT: e-mail and a new password with its hint, one primary button, the way back to sign in', async () => {
    const { container } = await renderWithRouter(<Harness />)
    assertScreenContracts(container)
    expect(screen.getByRole('heading', { level: 1, name: 'Tạo tài khoản' })).toBeInTheDocument()
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('autocomplete', 'new-password')
    expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription('Ít nhất 8 ký tự.')
    expect(screen.getAllByRole('button', { name: 'Đăng ký' })).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login?next=%2Fstudy')
  })

  it('ST-S-REGISTER-VALIDATION and ST-S-REGISTER-SUBMITTING', async () => {
    await renderWithRouter(<Harness passwordError="Mật khẩu cần ít nhất 8 ký tự." pending />)
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Mật khẩu')).toHaveAccessibleDescription('Ít nhất 8 ký tự. Mật khẩu cần ít nhất 8 ký tự.')
    expect(screen.getByRole('button', { name: 'Đang tạo tài khoản…' })).toBeDisabled()
  })

  it('ST-S-REGISTER-LOCKOUT and ST-S-REGISTER-UNAVAILABLE', async () => {
    await renderWithRouter(<Harness unavailable lockout={{ locked: true, secondsLeft: 75, total: 90 }} />)
    expect(screen.getByText('Thử lại sau 1:15')).toBeInTheDocument()
    expect(screen.getByText(/Ứng dụng chưa được cấu hình/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đăng ký' })).toBeDisabled()
  })

  it('ST-S-REGISTER-CHECK-EMAIL: OTP code input, resend countdown, resent status and "different e-mail"', async () => {
    const onUseDifferentEmail = vi.fn()
    const onResend = vi.fn()
    const onSubmitOtp = vi.fn((event?: { preventDefault?: () => void }) => event?.preventDefault?.())
    const user = userEvent.setup()
    await renderWithRouter(
      <Harness
        confirmationSentTo="ban@example.com"
        resendSecondsLeft={35}
        onResend={onResend}
        onSubmitOtp={onSubmitOtp}
        onUseDifferentEmail={onUseDifferentEmail}
      />,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Kiểm tra email của bạn' })).toBeInTheDocument()
    expect(screen.getByText('ban@example.com')).toBeInTheDocument()
    expect(screen.getByLabelText('Mã xác nhận 6 chữ số')).toHaveAttribute('autocomplete', 'one-time-code')
    expect(screen.getByRole('button', { name: 'Gửi lại sau 35 giây' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Xác nhận mã' }))
    expect(onSubmitOtp).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Dùng email khác' }))
    expect(onUseDifferentEmail).toHaveBeenCalledOnce()
  })

  it('resends the signup confirmation email once the countdown reaches zero', async () => {
    const onResend = vi.fn()
    const user = userEvent.setup()
    await renderWithRouter(<Harness confirmationSentTo="ban@example.com" resendSecondsLeft={0} resent={1} onResend={onResend} />)
    expect(screen.getByRole('status')).toHaveTextContent('Đã gửi lại email xác nhận.')
    await user.click(screen.getByRole('button', { name: 'Gửi lại email xác nhận' }))
    expect(onResend).toHaveBeenCalledOnce()
  })
})

describe('SignUpView Google sign-in', () => {
  it('offers Google as a secondary way in and starts it on click', async () => {
    const user = userEvent.setup()
    const onStart = vi.fn()
    await renderWithRouter(<Harness google={{ pending: false, onStart }} />)
    const google = screen.getByRole('button', { name: 'Tiếp tục với Google' })
    expect(google).toHaveAttribute('type', 'button')
    expect(screen.getByText('hoặc')).toBeInTheDocument()
    await user.click(google)
    expect(onStart).toHaveBeenCalledOnce()
  })

  it('is disabled with a busy label while the browser goes to Google', async () => {
    await renderWithRouter(<Harness google={{ pending: true, onStart: vi.fn() }} />)
    expect(screen.getByRole('button', { name: 'Đang chuyển tới Google…' })).toBeDisabled()
  })
})
