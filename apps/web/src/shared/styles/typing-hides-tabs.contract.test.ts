// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const behaviour = readFileSync(join(here, 'behaviour.css'), 'utf8')
const tokens = readFileSync(join(here, '../../index.css'), 'utf8')

function block(source: string, start: number): string {
  const open = source.indexOf('{', start)
  let depth = 0
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    if (source[index] === '}') depth -= 1
    if (depth === 0) return source.slice(open + 1, index)
  }
  throw new Error('unbalanced block')
}

function typingRule(): { field: string; body: string; mediaStart: number; ruleStart: number } {
  const match = /body:has\(((?:[^{])*?):focus\)\s*\{/.exec(behaviour)
  if (match === null) throw new Error('no body:has(<text field>:focus) rule in behaviour.css')
  return { field: match[1]!, body: block(behaviour, match.index), mediaStart: behaviour.indexOf('@media (width < 48rem) {'), ruleStart: match.index }
}

function focusOn(html: string): Element {
  document.body.innerHTML = html
  const element = document.body.firstElementChild as HTMLElement
  element.focus()
  return element
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('behaviour.css hides the phone tab bar while a text field has focus', () => {
  it('lives in the phone media block, where the tab bar exists', () => {
    const { mediaStart, ruleStart } = typingRule()
    expect(mediaStart).toBeGreaterThan(-1)
    expect(ruleStart).toBeGreaterThan(mediaStart)
    expect(block(behaviour, mediaStart)).toContain(behaviour.slice(ruleStart, ruleStart + 40))
  })

  it('takes the tab bar out of the layout, not only out of sight', () => {
    expect(typingRule().body).toMatch(/&\s*\[data-chrome='tabs'\]\s*\{\s*display:\s*none;\s*\}/)
  })

  it('drops everything placed over the tab bar to the bottom edge', () => {
    expect(typingRule().body).toMatch(/--tab-bar-clearance:\s*env\(safe-area-inset-bottom\);/)
    const utility = /@utility bottom-above-tabs\s*\{([^}]*)\}/.exec(tokens)
    expect(utility).not.toBeNull()
    expect(utility![1]).toMatch(/bottom:\s*calc\(var\(--tab-bar-clearance,\s*4rem \+ 1px \+ env\(safe-area-inset-bottom\)\) \+ 0\.5rem\);/)
  })

  it.each([
    ['a text input', '<input type="text" />'],
    ['an input with no type', '<input />'],
    ['a search input', '<input type="search" />'],
    ['an e-mail input', '<input type="email" />'],
    ['a number input', '<input type="number" />'],
    ['an input on the app keyboard', '<input inputmode="none" />'],
    ['a textarea', '<textarea></textarea>'],
    ['a rich text editor', '<div contenteditable="true"></div>'],
    ['a bare contenteditable', '<div contenteditable=""></div>'],
  ])('counts %s as typing', (_, html) => {
    expect(focusOn(html).matches(`${typingRule().field}:focus`)).toBe(true)
  })

  it.each([
    ['a checkbox', '<input type="checkbox" />'],
    ['a radio', '<input type="radio" />'],
    ['a range', '<input type="range" />'],
    ['a file input', '<input type="file" />'],
    ['a button input', '<input type="button" />'],
    ['a submit input', '<input type="submit" />'],
    ['a color input', '<input type="color" />'],
    ['a read-only input', '<input type="text" readonly />'],
    ['a read-only textarea', '<textarea readonly></textarea>'],
    ['a button', '<button>x</button>'],
    ['a non-editable region', '<div contenteditable="false" tabindex="0"></div>'],
  ])('does not count %s as typing', (_, html) => {
    expect(focusOn(html).matches(`${typingRule().field}:focus`)).toBe(false)
  })
})
