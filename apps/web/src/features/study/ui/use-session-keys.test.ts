// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'

import { isListenKey, isSessionKey } from './use-session-keys'

function press(target: Element, init: KeyboardEventInit): KeyboardEvent {
  let seen: KeyboardEvent | null = null
  window.addEventListener('keydown', (event) => (seen = event), { once: true })
  target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }))
  return seen!
}

describe('the keys of a study session', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('takes a key pressed on the page, not one typed in a field, menu, listbox, slider or popover', () => {
    document.body.innerHTML =
      '<main><button>Hiện đáp án</button></main><input /><div role="menu"><button role="menuitem">Ẩn từ</button></div><div role="listbox"><span>A</span></div><div role="slider"></div><div data-slot="popover-content"><button>Cỡ chữ</button></div><div contenteditable="true"></div>'
    expect(isSessionKey(press(document.body, { key: '1' }))).toBe(true)
    expect(isSessionKey(press(document.querySelector('main button')!, { key: '2' }))).toBe(true)
    expect(isSessionKey(press(document.querySelector('input')!, { key: '1' }))).toBe(false)
    expect(isSessionKey(press(document.querySelector('[role="menuitem"]')!, { key: 'r' }))).toBe(false)
    expect(isSessionKey(press(document.querySelector('[role="listbox"] span')!, { key: '1' }))).toBe(false)
    expect(isSessionKey(press(document.querySelector('[role="slider"]')!, { key: 'ArrowRight' }))).toBe(false)
    expect(isSessionKey(press(document.querySelector('[data-slot="popover-content"] button')!, { key: '2' }))).toBe(false)
    const editable = document.querySelector<HTMLElement>('[contenteditable]')!
    Object.defineProperty(editable, 'isContentEditable', { value: true })
    expect(isSessionKey(press(editable, { key: 'r' }))).toBe(false)
  })

  it.each([
    '<div role="dialog"><button>Lưu</button></div>',
    '<div role="alertdialog"><button>Xoá</button></div>',
    '<div data-slot="sheet-content" data-open=""><button>Ẩn từ</button></div>',
    '<div data-slot="dropdown-menu-content" data-open=""><button>Ẩn từ</button></div>',
    '<div data-slot="popover-content" data-open=""><button>Cỡ chữ</button></div>',
  ])('blocks keys fired on document.body whenever an overlay is open (%s)', (overlay) => {
    document.body.innerHTML = `<main><button>Hiện đáp án</button></main>${overlay}`
    expect(isSessionKey(press(document.body, { key: ' ' }))).toBe(false)
    expect(isSessionKey(press(document.body, { key: '1' }))).toBe(false)
    expect(isSessionKey(press(document.body, { key: 'r' }))).toBe(false)
  })

  it('preserves focused controls and ignores held or composing keys', () => {
    document.body.innerHTML =
      '<button>B</button><span role="menuitem">M</span><span role="menuitemcheckbox">MC</span><span role="checkbox">C</span><span role="switch">S</span>'
    for (const selector of ['button', '[role="menuitem"]', '[role="menuitemcheckbox"]', '[role="checkbox"]', '[role="switch"]']) {
      const control = document.querySelector(selector)!
      expect(isSessionKey(press(control, { key: ' ' }))).toBe(false)
      expect(isSessionKey(press(control, { key: 'Enter' }))).toBe(false)
    }
    expect(isSessionKey(press(document.body, { key: '2', repeat: true }))).toBe(false)
    expect(isSessionKey(press(document.body, { key: 'r', isComposing: true }))).toBe(false)
  })

  it('leaves a key with a modifier to the browser', () => {
    expect(isSessionKey(press(document.body, { key: 'r', ctrlKey: true }))).toBe(false)
    expect(isSessionKey(press(document.body, { key: 'r', metaKey: true }))).toBe(false)
    expect(isSessionKey(press(document.body, { key: '1', altKey: true }))).toBe(false)
  })

  it('reads R in either case as listen again', () => {
    expect(isListenKey(new KeyboardEvent('keydown', { key: 'r' }))).toBe(true)
    expect(isListenKey(new KeyboardEvent('keydown', { key: 'R' }))).toBe(true)
    expect(isListenKey(new KeyboardEvent('keydown', { key: 't' }))).toBe(false)
  })
})
