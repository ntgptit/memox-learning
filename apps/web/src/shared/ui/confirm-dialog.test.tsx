import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { ConfirmDialog } from './confirm-dialog'

function open(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const onConfirm = vi.fn()
  const onOpenChange = vi.fn()
  renderWithIntl(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="Xoá bộ thẻ?"
      description="Thẻ và tiến độ của bộ này sẽ mất."
      confirmLabel="Xoá"
      cancelLabel="Huỷ"
      onConfirm={onConfirm}
      destructive
      {...props}
    />,
  )
  return { onConfirm, onOpenChange }
}

describe('ConfirmDialog', () => {
  it('asks with a title and what will be lost, and confirms', async () => {
    const user = userEvent.setup()
    const { onConfirm } = open()
    expect(screen.getByRole('alertdialog', { name: 'Xoá bộ thẻ?' })).toHaveAccessibleDescription('Thẻ và tiến độ của bộ này sẽ mất.')
    await user.click(screen.getByRole('button', { name: 'Xoá' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('closes on cancel without confirming', async () => {
    const user = userEvent.setup()
    const { onConfirm, onOpenChange } = open()
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('waits while the action runs: both buttons are disabled', () => {
    open({ pending: true })
    expect(screen.getByRole('button', { name: 'Xoá' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Huỷ' })).toBeDisabled()
  })

  it('holds what must be answered first and waits for it, while Huỷ still closes', async () => {
    const user = userEvent.setup()
    const { onConfirm, onOpenChange } = open({ children: <p>Gõ lại e-mail</p>, confirmDisabled: true })
    expect(screen.getByText('Gõ lại e-mail')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Xoá' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Huỷ' }))
    expect(onOpenChange).toHaveBeenCalledWith(false, expect.anything())
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('has no scrolling body when it only asks', () => {
    open()
    expect(screen.getByRole('alertdialog', { name: 'Xoá bộ thẻ?' }).querySelector('[data-slot="alert-dialog-body"]')).toBeNull()
  })

  it('puts what it holds in the scrolling body between the question and the buttons', () => {
    open({ children: <input aria-label="Lý do" /> })
    const body = screen.getByRole('textbox', { name: 'Lý do' }).closest('[data-slot="alert-dialog-body"]')
    expect(body).not.toBeNull()
    expect(body).not.toContainElement(screen.getByRole('button', { name: 'Xoá' }))
  })
})
