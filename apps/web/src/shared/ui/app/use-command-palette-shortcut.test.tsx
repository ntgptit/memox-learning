import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useCommandPaletteShortcut } from './use-command-palette-shortcut'

function ShortcutHost({ open, onToggle, disabled }: { open: boolean; onToggle: () => void; disabled?: boolean }) {
  useCommandPaletteShortcut({ open, onToggle, disabled })
  return (
    <div>
      <textarea aria-label="editor" />
      <div contentEditable suppressContentEditableWarning data-testid="rich">
        hello
      </div>
    </div>
  )
}

describe('useCommandPaletteShortcut', () => {
  it('toggles on Cmd+K and Ctrl+K', () => {
    const onToggle = vi.fn()
    render(<ShortcutHost open={false} onToggle={onToggle} />)

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', metaKey: true })
    fireEvent.keyDown(window, { key: 'K', code: 'KeyK', ctrlKey: true })
    expect(onToggle).toHaveBeenCalledTimes(2)
  })

  it('ignores repeat, composing, alt/shift modifiers, and disabled state', () => {
    const onToggle = vi.fn()
    const { rerender } = render(<ShortcutHost open={false} onToggle={onToggle} />)

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true, repeat: true })
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true, isComposing: true })
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true, shiftKey: true })
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true, altKey: true })
    expect(onToggle).not.toHaveBeenCalled()

    rerender(<ShortcutHost open={false} onToggle={onToggle} disabled />)
    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    expect(onToggle).not.toHaveBeenCalled()
  })

  it('does not open when another dialog or alertdialog is open, or inside a textarea or contenteditable', () => {
    const onToggle = vi.fn()
    const { getByLabelText, getByTestId, rerender } = render(
      <>
        <ShortcutHost open={false} onToggle={onToggle} />
        <div role="alertdialog">confirm</div>
      </>,
    )

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', ctrlKey: true })
    expect(onToggle).not.toHaveBeenCalled()

    rerender(<ShortcutHost open={false} onToggle={onToggle} />)

    fireEvent.keyDown(getByLabelText('editor'), { key: 'k', code: 'KeyK', ctrlKey: true })
    fireEvent.keyDown(getByTestId('rich'), { key: 'k', code: 'KeyK', metaKey: true })
    expect(onToggle).not.toHaveBeenCalled()
  })

  it('still allows Cmd/Ctrl+K to close when the palette itself is open', () => {
    const onToggle = vi.fn()
    render(
      <>
        <ShortcutHost open onToggle={onToggle} />
        <div role="dialog">palette</div>
      </>,
    )

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK', metaKey: true })
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})
