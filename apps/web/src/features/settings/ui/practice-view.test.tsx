import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { PracticeView, type PracticeViewProps } from './practice-view'

function setup(overrides: Partial<PracticeViewProps> = {}) {
  const props: PracticeViewProps = {
    singleGame: 'leitner',
    singleGameChoices: ['leitner', 'simple', 'blitz'],
    recallSeconds: 10,
    recallChoices: [5, 10, 15],
    separators: [',', ';'],
    separatorChoices: [',', ';'],
    languages: [{ code: 'de', name: 'Tiếng Đức', caseSensitive: true }],
    onSingleGame: vi.fn(),
    onRecallSeconds: vi.fn(),
    onSeparators: vi.fn(),
    onCaseSensitive: vi.fn(),
    ...overrides,
  }
  const { container } = renderWithIntl(
    <div className="flex flex-col gap-6">
      <PracticeView {...props} />
    </div>,
  )
  assertScreenContracts(container)
  return props
}

describe('PracticeView (SCR-C-SETTINGS-PRACTICE, ACT-C-SETTINGS-PRACTICE-EDIT)', () => {
  it('saves the Recall countdown and a separator on change', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('combobox', { name: 'Đếm ngược' }))
    await user.click(await screen.findByRole('option', { name: '15 giây' }))
    expect(props.onRecallSeconds).toHaveBeenCalledWith(15)
    await user.click(screen.getByRole('button', { name: 'Dấu phẩy ( , )' }))
    expect(props.onSeparators).toHaveBeenCalledWith([';'])
  })

  it('has a letter-case switch per deck language, and says so when there is none yet', async () => {
    const user = userEvent.setup()
    const props = setup()
    await user.click(screen.getByRole('switch', { name: 'Tiếng Đức' }))
    expect(props.onCaseSensitive).toHaveBeenCalledWith('de', false)
  })

  it('says to add a deck when no language is known (ST-C-SETTINGS-PRACTICE-NO-LANGUAGES)', () => {
    setup({ languages: [] })
    expect(screen.getByText('Thêm bộ thẻ để chọn theo từng ngôn ngữ.')).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })
})
