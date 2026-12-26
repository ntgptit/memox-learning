import { zodResolver } from '@hookform/resolvers/zod'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useForm } from 'react-hook-form'
import { describe, expect, it, vi } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { signInSchema } from '../domain/auth-forms'
import { SignInView, type SignInViewProps } from './sign-in-view'

type Props = Omit<SignInViewProps, 'control'>

const BASE: Props = { unavailable: false, pending: false, lockout: { locked: false, secondsLeft: 0, total: null }, errorText: null, emailError: undefined, passwordError: undefined, onSubmit: vi.fn(), google: { pending: false, onStart: vi.fn() } }

function Harness(props: Partial<Props>) {
  const form = useForm({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } })
  return <SignInView control={form.control} {...BASE} {...props} />
}

describe('SignInView (SCR-S-LOGIN)', () => {
  it('ST-S-LOGIN-DEFAULT: the title, e-mail and password, one primary button, links to forgot password and to sign up', async () => {
    const { container } = await renderWithRouter(<Harness next="/decks" />)
    assertScreenContracts(container)
    expect(screen.getByRole('heading', { level: 1, name: 'Đăng nhập' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('type', 'email')
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('autocomplete', 'current-password')
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toHaveAttribute('type', 'submit')
    expect(screen.getByRole('link', { name: 'Quên mật khẩu?' })).toHaveAttribute('href', '/forgot-password')
    expect(screen.getByRole('link', { name: 'Đăng ký' })).toHaveAttribute('href', '/register?next=%2Fdecks')
  })

  it('shows and hides the password with the button inside the field', async () => {
    const user = userEvent.setup()
    await renderWithRouter(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Hiện mật khẩu' }))
    expect(screen.getByLabelText('Mật khẩu')).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Ẩn mật khẩu' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('ST-S-LOGIN-VALIDATION: the field error is linked to the field and marks it invalid', async () => {
    await renderWithRouter(<Harness emailError="Email không hợp lệ." />)
    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Email không hợp lệ.')
  })

  it('ST-S-LOGIN-SUBMITTING: the button is disabled with the busy label', async () => {
    await renderWithRouter(<Harness pending />)
    expect(screen.getByRole('button', { name: 'Đang đăng nhập…' })).toBeDisabled()
  })

  it('ST-S-LOGIN-LOCKOUT: the countdown, the button disabled until ready, and reset instead', async () => {
    await renderWithRouter(<Harness lockout={{ locked: true, secondsLeft: 42, total: 60 }} />)
    expect(screen.getByText('Thử lại sau 0:42')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Đặt lại mật khẩu thay vì chờ' })).toHaveAttribute('href', '/forgot-password')
  })

  it('ST-S-LOGIN-UNAVAILABLE and ST-S-LOGIN-CALLBACK-FAILED: a notice above the form', async () => {
    await renderWithRouter(<Harness unavailable callbackFailed />)
    const notices = screen.getAllByRole('alert')
    expect(notices.map((notice) => notice.textContent)).toEqual([
      expect.stringContaining('Liên kết đăng nhập không hợp lệ'),
      expect.stringContaining('Ứng dụng chưa được cấu hình'),
    ])
  })

  it('shows the error of the last sign-in call and submits through the form', async () => {
    const onSubmit = vi.fn((event?: { preventDefault?: () => void }) => event?.preventDefault?.())
    const user = userEvent.setup()
    await renderWithRouter(<Harness errorText="Email hoặc mật khẩu không đúng." onSubmit={onSubmit} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })

  it('ST-S-LOGIN-EMAIL-UNCONFIRMED: offers an inline resend button with status when email is not confirmed', async () => {
    const onResendConfirmation = vi.fn()
    const user = userEvent.setup()
    await renderWithRouter(
      <Harness
        errorText="Email chưa được xác nhận. Hãy mở liên kết trong email đăng ký."
        unconfirmedEmail="ban@example.com"
        resent={1}
        resendSecondsLeft={0}
        onResendConfirmation={onResendConfirmation}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Đã gửi lại email xác nhận.')
    await user.click(screen.getByRole('button', { name: 'Gửi lại email xác nhận' }))
    expect(onResendConfirmation).toHaveBeenCalledOnce()
  })
})

describe('SignInView Google sign-in', () => {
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
