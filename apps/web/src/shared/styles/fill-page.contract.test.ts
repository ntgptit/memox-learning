import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./behaviour.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function declarationsOf(selector: string): Map<string, string> {
  const wanted = selector.replace(/\s+/g, ' ').trim()
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  const rule = rules.find(([, head]) => head?.replace(/\s+/g, ' ').trim() === wanted)
  expect(rule, `behaviour.css has no rule for ${wanted}`).toBeDefined()
  const body = rule?.[2] ?? ''
  return new Map(body.split(';').map((line) => line.split(':').map((part) => part.trim())).filter((pair): pair is [string, string] => pair.length === 2 && pair[0] !== ''))
}

const BOUNDED_COLUMN = { display: 'flex', 'flex-direction': 'column', flex: '1 1 0%', 'min-height': '0' }

describe('behaviour.css keeps a data-fill-page page one screen tall', () => {
  it('fixes the frame around #main-content to the screen height and clips it', () => {
    const frame = declarationsOf(':has(> #main-content [data-fill-page])')
    expect(frame.get('display')).toBe('flex')
    expect(frame.get('flex-direction')).toBe('column')
    expect(frame.get('height')).toMatch(/^calc\(var\(--vvh,\s*100dvh\)\s*-\s*env\(safe-area-inset-top\)\s*-\s*env\(safe-area-inset-bottom\)\)$/)
    expect(frame.get('overflow')).toBe('hidden')
  })

  it('makes #main-content a bounded column (flex 1 1 0%, min-height 0)', () => {
    const main = declarationsOf('#main-content:has([data-fill-page])')
    for (const [property, value] of Object.entries(BOUNDED_COLUMN)) expect(main.get(property), property).toBe(value)
  })

  it('passes the bounded column through every wrapper between #main-content and the page, and to the page itself', () => {
    const chain = declarationsOf('#main-content:has([data-fill-page]) > :has([data-fill-page]), [data-fill-page]')
    for (const [property, value] of Object.entries(BOUNDED_COLUMN)) expect(chain.get(property), property).toBe(value)
  })
})
