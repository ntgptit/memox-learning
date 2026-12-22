import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { SiteChoiceDialog } from './site-choice-dialog'

describe('SiteChoiceDialog (SCR-S-SITE-CHOICE)', () => {
  it('ST-S-SITE-CHOICE-OPEN: a titled dialog with the two sites, the learner site focused first', async () => {
    renderWithIntl(<SiteChoiceDialog onChoose={vi.fn()} />)
    const dialog = await screen.findByRole('dialog', { name: 'Bạn muốn vào trang nào?' })
    assertScreenContracts(dialog)
    expect(dialog).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Trang học' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Trang quản trị' })).toBeInTheDocument()
  })

  it('hands the chosen site and whether to remember it', async () => {
    const onChoose = vi.fn()
    const user = userEvent.setup()
    renderWithIntl(<SiteChoiceDialog onChoose={onChoose} />)
    await user.click(await screen.findByRole('checkbox', { name: 'Ghi nhớ lựa chọn này' }))
    await user.click(screen.getByRole('button', { name: 'Trang quản trị' }))
    expect(onChoose).toHaveBeenCalledWith('admin', true)
  })

  it('lands on the learner site without remembering when closed with Escape', async () => {
    const onChoose = vi.fn()
    const user = userEvent.setup()
    renderWithIntl(<SiteChoiceDialog onChoose={onChoose} />)
    await screen.findByRole('dialog')
    await user.keyboard('{Escape}')
    expect(onChoose).toHaveBeenCalledWith('client', false)
  })
})
