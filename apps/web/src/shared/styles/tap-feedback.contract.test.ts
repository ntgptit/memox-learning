// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const tokens = readFileSync(join(here, '../../index.css'), 'utf8')

function block(source: string, open: number): string {
  let depth = 0
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    if (source[index] === '}') depth -= 1
    if (depth === 0) return source.slice(open + 1, index)
  }
  throw new Error('unbalanced block')
}

const base = block(tokens, tokens.indexOf('{', tokens.indexOf('@layer base {')))

function pressRule(): { target: string; body: string } {
  const match = /(:where\([^{]*?):active\s*\{/.exec(base)
  if (match === null) throw new Error('no :where(...):active press rule in @layer base of index.css')
  return { target: match[1]!, body: block(base, base.indexOf('{', match.index)) }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('index.css replaces the browser tap highlight with a press state of the app', () => {
  it('turns the default tap highlight off on the whole document, in @layer base', () => {
    const html = /(?:^|\n)\s*html\s*\{([^}]*)\}/.exec(base)
    expect(html).not.toBeNull()
    expect(html![1]).toMatch(/-webkit-tap-highlight-color:\s*transparent;/)
  })

  it('gives a press state on a touch screen to the controls that have none of their own', () => {
    const coarse = base.indexOf('@media (pointer: coarse)')
    expect(coarse).toBeGreaterThan(-1)
    expect(block(base, base.indexOf('{', coarse))).toContain(':active')
    expect(pressRule().body).toMatch(/opacity:\s*[0-9.]+;/)
  })

  it.each([
    ['a link', '<a href="/decks">x</a>'],
    ['a tab bar link', '<a href="/decks" class="group/tab flex">x</a>'],
    ['a role=button element', '<div role="button" tabindex="0">x</div>'],
    ['a summary', '<details><summary>x</summary></details>'],
  ])('covers %s', (_, html) => {
    document.body.innerHTML = html
    expect(document.body.querySelector('a, [role], summary')!.matches(pressRule().target)).toBe(true)
  })

  it.each([
    ['a Button', '<button data-slot="button">x</button>'],
    ['a link drawn as a Button', '<a href="/x" class="group/button inline-flex">x</a>'],
    ['an anchor without href', '<a>x</a>'],
  ])('leaves %s to its own press state', (_, html) => {
    document.body.innerHTML = html
    expect(document.body.firstElementChild!.matches(pressRule().target)).toBe(false)
  })
})
