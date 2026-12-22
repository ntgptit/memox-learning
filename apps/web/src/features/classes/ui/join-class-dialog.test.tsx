import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { JoinClassDialog, type JoinClassDialogProps } from './join-class-dialog'

const props = (patch: Partial<JoinClassDialogProps> = {}): JoinClassDialogProps => ({
  open: true,
  onOpenChange: vi.fn(),
  code: '',
  onCodeChange: vi.fn(),
  missing: 8,
  codeError: null,
  needsName: false,
  name: '',
  onNameChange: vi.fn(),
  nameError: undefined,
  formError: null,
  loadingName: false,
  pending: false,
  onSubmit: vi.fn(),
  ...patch,
})

describe('JoinClassDialog (SCR-C-JOIN-CLASS)', () => {
  it('has a title, the code field, and Vào lớp locked until 8 characters (ST-C-JOIN-CLASS-OPEN)', async () => {
    const onCodeChange = vi.fn()
    renderWithIntl(<JoinClassDialog {...props({ onCodeChange, code: 'K7MQ', missing: 4 })} />)
    expect(screen.getByRole('heading', { name: 'Vào lớp bằng mã' })).toBeInTheDocument()
    assertScreenContracts(document.body)
    expect(screen.getByText('Còn 4 ký tự')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Vào lớp' })).toBeDisabled()
    await userEvent.type(screen.getByRole('textbox', { name: 'Mã lớp' }), 'x')
    expect(onCodeChange).toHaveBeenCalledWith('K7MQx')
    expect(screen.queryByRole('textbox', { name: 'Tên hiển thị trong lớp' })).toBeNull()
  })

  it('asks the display name on a first join and sends (ACT-C-JOIN-CLASS-SUBMIT)', async () => {
    const onSubmit = vi.fn()
    renderWithIntl(<JoinClassDialog {...props({ onSubmit, code: 'K7MQ2XPA', missing: 0, needsName: true })} />)
    expect(screen.getByRole('textbox', { name: 'Tên hiển thị trong lớp' })).toBeInTheDocument()
    expect(screen.getByText('Giáo viên thấy tên này, không thấy e-mail của bạn.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Vào lớp' }))
    expect(onSubmit).toHaveBeenCalled()
  })

  it('marks a wrong code and a bad name, and shows a refusal that is not about the code (ST-C-JOIN-CLASS-VALIDATION, -FULL)', () => {
    renderWithIntl(<JoinClassDialog {...props({ code: 'K7MQ2XPA', missing: 0, needsName: true, codeError: 'Mã không đúng', nameError: 'Nhập tên hiển thị.', formError: 'Bạn đang dạy lớp này' })} />)
    expect(screen.getByRole('textbox', { name: 'Mã lớp' })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('textbox', { name: 'Tên hiển thị trong lớp' })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Mã không đúng')).toBeInTheDocument()
    expect(screen.getByText('Bạn đang dạy lớp này')).toBeInTheDocument()
  })

  it('locks the fields and the button while joining (ST-C-JOIN-CLASS-SUBMITTING), and Huỷ closes (ACT-C-JOIN-CLASS-CANCEL)', async () => {
    const onOpenChange = vi.fn()
    const view = renderWithIntl(<JoinClassDialog {...props({ code: 'K7MQ2XPA', missing: 0, pending: true })} />)
    expect(screen.getByRole('button', { name: 'Vào lớp' })).toBeDisabled()
    expect(screen.getByRole('textbox', { name: 'Mã lớp' })).toBeDisabled()
    view.unmount()
    renderWithIntl(<JoinClassDialog {...props({ onOpenChange })} />)
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
