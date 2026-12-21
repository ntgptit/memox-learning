import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useLongPress } from './use-long-press'

function Tile({ onLongPress, onOpen }: { onLongPress: () => void; onOpen: () => void }) {
  const press = useLongPress(onLongPress)
  return (
    <div {...press}>
      <a
        href="/decks/d1"
        data-main=""
        onClick={(event) => {
          event.preventDefault()
          onOpen()
        }}
      >
        Món ăn
      </a>
      <button type="button">menu</button>
    </div>
  )
}

describe('useLongPress', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('fires on a 0.5 s touch hold that starts on the tile\'s main link, and swallows the click that ends it', () => {
    const onLongPress = vi.fn()
    const onOpen = vi.fn()
    render(<Tile onLongPress={onLongPress} onOpen={onOpen} />)
    const link = screen.getByRole('link', { name: 'Món ăn' })
    fireEvent.pointerDown(link, { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(500))
    expect(onLongPress).toHaveBeenCalledTimes(1)
    fireEvent.click(link)
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('leaves a hold that starts on another control of the tile to that control', () => {
    const onLongPress = vi.fn()
    render(<Tile onLongPress={onLongPress} onOpen={vi.fn()} />)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'menu' }), { pointerType: 'touch', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(600))
    expect(onLongPress).not.toHaveBeenCalled()
  })

  it('cancels when the finger moves (a scroll), and ignores a mouse', () => {
    const onLongPress = vi.fn()
    render(<Tile onLongPress={onLongPress} onOpen={vi.fn()} />)
    const link = screen.getByRole('link', { name: 'Món ăn' })
    fireEvent.pointerDown(link, { pointerType: 'touch', clientX: 10, clientY: 10 })
    fireEvent.pointerMove(link, { pointerType: 'touch', clientX: 10, clientY: 30 })
    act(() => vi.advanceTimersByTime(600))
    fireEvent.pointerDown(link, { pointerType: 'mouse', clientX: 10, clientY: 10 })
    act(() => vi.advanceTimersByTime(600))
    expect(onLongPress).not.toHaveBeenCalled()
  })
})
