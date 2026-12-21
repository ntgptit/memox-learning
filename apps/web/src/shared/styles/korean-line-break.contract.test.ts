import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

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

describe('Korean line breaking', () => {
  it('breaks Korean text between words only, for the interface and any content marked lang="ko"', () => {
    const match = /(^|\n)\s*:lang\(ko\)\s*\{/.exec(base)
    expect(match, ':lang(ko) rule in @layer base of index.css').not.toBeNull()
    const body = block(base, base.indexOf('{', match!.index))
    expect(body).toMatch(/word-break:\s*keep-all/)
    expect(body).toMatch(/overflow-wrap:\s*break-word/)
  })
})
