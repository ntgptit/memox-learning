import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const css = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function typeRoles(): { name: string; body: string }[] {
  const roles: { name: string; body: string }[] = []
  for (const match of css.matchAll(/@utility (type-[a-z0-9-]+) \{/g)) {
    let depth = 1
    let at = match.index + match[0].length
    while (depth > 0 && at < css.length) {
      if (css[at] === '{') depth += 1
      if (css[at] === '}') depth -= 1
      at += 1
    }
    roles.push({ name: match[1]!, body: css.slice(match.index + match[0].length, at - 1) })
  }
  return roles
}

describe('the type roles of index.css', () => {
  it('are found (guards against a silently empty parse)', () => {
    expect(typeRoles().map((role) => role.name)).toEqual(expect.arrayContaining(['type-display', 'type-title', 'type-lead', 'type-body']))
  })

  it('never use the text-wrap shorthand, so `truncate` next to a role still cuts with "…"', () => {
    const offenders = typeRoles().filter((role) => /(^|[;{\s])text-wrap\s*:/.test(role.body)).map((role) => role.name)
    expect(offenders).toEqual([])
  })

  it('keep the line breaking of 24.2k: headings balance, paragraphs pretty', () => {
    const style = (name: string) => typeRoles().find((role) => role.name === name)?.body.match(/text-wrap-style:\s*(\w+)/)?.[1]
    expect(['type-display', 'type-title', 'type-heading', 'type-item', 'type-object-title'].map(style)).toEqual(['balance', 'balance', 'balance', 'balance', 'balance'])
    expect(['type-body', 'type-lead', 'type-meta'].map(style)).toEqual(['pretty', 'pretty', 'pretty'])
  })
})
