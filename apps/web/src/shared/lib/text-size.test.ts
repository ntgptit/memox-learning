import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

import { TEXT_SIZES, isTextSize, readTextSize } from './text-size'

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../index.css'), 'utf8')

function rootRule(size: string): string | undefined {
  return css.match(new RegExp(`html\\[data-text-size='${size}'\\]\\s*\\{([^}]*)\\}`))?.[1]
}

describe('interface text size', () => {
  it('has three levels: small, default and one large', () => {
    expect(TEXT_SIZES).toEqual(['sm', 'md', 'lg'])
    expect(isTextSize('xl')).toBe(false)
  })

  it('reads the extra large a learner saved before as large, and leaves every other value alone', () => {
    expect(readTextSize('xl')).toBe('lg')
    expect(readTextSize('sm')).toBe('sm')
    expect(readTextSize('huge')).toBe('huge')
    expect(readTextSize(undefined)).toBeUndefined()
  })

  it('draws large at 125% with the spacing of the default size', () => {
    expect(rootRule('lg')).toMatch(/font-size:\s*125%/)
    expect(rootRule('lg')).toMatch(/--spacing:\s*4px/)
  })

  it('gives large the large-type layout rules, and keeps no rule for a level that is gone', () => {
    expect(css).toContain("@custom-variant large-type (:where(html[data-text-size='lg']) &);")
    expect(css).not.toContain("data-text-size='xl'")
  })
})
