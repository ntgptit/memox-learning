import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'
import { illustrationKeyOf } from '@/shared/lib/illustration-key'

import { IllustrationPicker } from './illustration-picker'

function Controlled({ initial, seed, onChange }: { initial: number | null; seed?: string; onChange: (key: number | null) => void }) {
  const [value, setValue] = useState(initial)
  return (
    <IllustrationPicker
      value={value}
      seed={seed}
      onValueChange={(key) => {
        setValue(key)
        onChange(key)
      }}
    />
  )
}

describe('IllustrationPicker (ADR 0009, 24.N5)', () => {
  it('starts folded on the current picture: Mặc định names the picture of the id', async () => {
    renderWithIntl(<IllustrationPicker value={null} seed="deck-42" onValueChange={() => undefined} />)
    const trigger = screen.getByRole('button', { name: 'Hình minh hoạ' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveAccessibleDescription(/^Mặc định \(/)
    await userEvent.click(trigger)
    const group = screen.getByRole('radiogroup', { name: 'Chọn hình minh hoạ' })
    expect(group).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(31)
    expect(screen.getByRole('radio', { name: /Mặc định/ })).toBeChecked()
    expect(illustrationKeyOf('deck-42')).toBeGreaterThan(0)
  })

  it('chooses a picture and goes back to the default (null)', async () => {
    const onChange = vi.fn()
    renderWithIntl(<Controlled initial={null} seed="deck-42" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: /Hình minh hoạ/ }))
    await userEvent.click(screen.getByRole('radio', { name: 'Xe buýt' }))
    expect(onChange).toHaveBeenLastCalledWith(30)
    expect(screen.getByRole('radio', { name: 'Xe buýt' })).toBeChecked()
    expect(screen.getByRole('button', { name: /Hình minh hoạ/ })).toHaveTextContent('Xe buýt')
    await userEvent.click(screen.getByRole('radio', { name: /Mặc định/ }))
    expect(onChange).toHaveBeenLastCalledWith(null)
  })

  it('opens on the stored key of an item, and an out-of-set value reads as the default', async () => {
    const { unmount } = renderWithIntl(<IllustrationPicker value={7} seed="x" onValueChange={() => undefined} defaultOpen />)
    expect(screen.getAllByRole('radio').filter((radio) => (radio as HTMLElement).getAttribute('aria-checked') === 'true')).toHaveLength(1)
    expect(screen.getByRole('radio', { name: /Mặc định/ })).not.toBeChecked()
    unmount()
    renderWithIntl(<IllustrationPicker value={42} seed="x" onValueChange={() => undefined} defaultOpen />)
    expect(screen.getByRole('radio', { name: /Mặc định/ })).toBeChecked()
  })

  it('has no picture to name for a new item without an id: Mặc định alone', () => {
    renderWithIntl(<IllustrationPicker value={null} onValueChange={() => undefined} />)
    expect(screen.getByRole('button', { name: /Hình minh hoạ/ })).toHaveTextContent(/Mặc định$/)
  })
})
