import { fireEvent, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useSaveShortcut } from './use-save-shortcut'

describe('useSaveShortcut (29.7, ACT-C-STORY-TERM-SAVE-KEY)', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('saves with S, also when an input method for Korean is on, but not with a modifier or a held key', () => {
    const onSave = vi.fn()
    renderHook(() => useSaveShortcut(onSave))
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    fireEvent.keyDown(document.body, { key: 'ㄴ', code: 'KeyS' })
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS', ctrlKey: true })
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS', metaKey: true })
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS', altKey: true })
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS', repeat: true })
    fireEvent.keyDown(document.body, { key: 'd', code: 'KeyD' })
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it('leaves S to a field, combobox or menu target', () => {
    const onSave = vi.fn()
    const field = document.createElement('textarea')
    const editor = document.createElement('div')
    editor.setAttribute('contenteditable', 'true')
    const combo = document.createElement('div')
    combo.setAttribute('role', 'combobox')
    const menu = document.createElement('div')
    menu.setAttribute('role', 'menu')
    const menuItem = document.createElement('button')
    menu.append(menuItem)
    document.body.append(field, editor, combo, menu)
    renderHook(() => useSaveShortcut(onSave))
    fireEvent.keyDown(field, { key: 's', code: 'KeyS' })
    fireEvent.keyDown(editor, { key: 's', code: 'KeyS' })
    fireEvent.keyDown(combo, { key: 's', code: 'KeyS' })
    fireEvent.keyDown(menuItem, { key: 's', code: 'KeyS' })
    expect(onSave).not.toHaveBeenCalled()
  })

  it('ignores S while another popover (such as font size), dialog, alertdialog or menu is open, but allows the term lookup popover', () => {
    const onSave = vi.fn()
    renderHook(() => useSaveShortcut(onSave))

    const fontPopover = document.createElement('div')
    fontPopover.setAttribute('data-slot', 'popover-content')
    fontPopover.setAttribute('data-open', '')
    document.body.append(fontPopover)
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    expect(onSave).not.toHaveBeenCalled()

    fontPopover.setAttribute('data-term-lookup', '')
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    expect(onSave).toHaveBeenCalledTimes(1)
    fontPopover.remove()

    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    document.body.append(dialog)
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    expect(onSave).toHaveBeenCalledTimes(1)

    const card = document.createElement('div')
    card.setAttribute('data-slot', 'term-card')
    dialog.append(card)
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    expect(onSave).toHaveBeenCalledTimes(2)
    dialog.remove()

    const alertDialog = document.createElement('div')
    alertDialog.setAttribute('role', 'alertdialog')
    document.body.append(alertDialog)
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    expect(onSave).toHaveBeenCalledTimes(2)
    alertDialog.remove()

    const listbox = document.createElement('div')
    listbox.setAttribute('role', 'listbox')
    document.body.append(listbox)
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it('listens only while there is a word to save', () => {
    const onSave = vi.fn()
    const { rerender } = renderHook(({ save }) => useSaveShortcut(save), { initialProps: { save: null as (() => void) | null } })
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    rerender({ save: onSave })
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('saves the word open now, after the reader moved to another word', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = renderHook(({ save }) => useSaveShortcut(save), { initialProps: { save: first as (() => void) | null } })
    rerender({ save: second })
    fireEvent.keyDown(document.body, { key: 's', code: 'KeyS' })
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })
})
