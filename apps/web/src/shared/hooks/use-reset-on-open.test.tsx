import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { useResetOnOpen } from './use-reset-on-open'

function Probe() {
  const [open, setOpen] = useState(true)
  const [text, setText] = useState('start')
  useResetOnOpen(open, () => setText('start'))
  return (
    <>
      <button onClick={() => setOpen(!open)}>toggle</button>
      <button onClick={() => setText('edited')}>edit</button>
      <p>{text}</p>
    </>
  )
}

describe('useResetOnOpen', () => {
  it('resets on every opening, not on closing', async () => {
    const user = userEvent.setup()
    render(<Probe />)
    await user.click(screen.getByText('edit'))
    expect(screen.getByText('edited')).toBeTruthy()
    await user.click(screen.getByText('toggle'))
    expect(screen.getByText('edited')).toBeTruthy()
    await act(async () => { await user.click(screen.getByText('toggle')) })
    expect(screen.getByText('start')).toBeTruthy()
  })
})
