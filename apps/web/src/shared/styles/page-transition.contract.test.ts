import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./behaviour.css', import.meta.url), 'utf8')

interface Rule {
  selector: string
  context: string[]
  body: string
}

function rules(source: string): Rule[] {
  const stack: string[] = []
  const bodies: string[] = []
  const found: Rule[] = []
  let head = ''
  for (const char of source) {
    if (char === '{') {
      stack.push(head.trim())
      bodies.push('')
      head = ''
    } else if (char === '}') {
      const selector = stack.pop()!
      const body = bodies.pop()! + head
      if (!selector.startsWith('@')) found.push({ selector, context: [...stack], body: body.trim() })
      head = ''
    } else {
      head += char
      if (char === ';' && bodies.length > 0) {
        bodies[bodies.length - 1] += head
        head = ''
      }
    }
  }
  return found
}

const all = rules(css)
const pageRules = all.filter((rule) => rule.selector.includes(':active-view-transition-type(page)'))
const motionGated = (rule: Rule) => rule.context.some((part) => part.includes('prefers-reduced-motion'))

const SHELL_SLOTS = [
  ['top-bar', '../ui/app/top-bar.tsx'],
  ['phone-bar', '../ui/app/phone-bar.tsx'],
  ['tab-bar', '../ui/app/tab-bar.tsx'],
  ['sidebar-container', '../../components/ui/sidebar.tsx'],
  ['admin-header', '../../app/admin/admin-frame.tsx'],
] as const

describe('behaviour.css keeps both learner and admin frames still while a page changes, whatever the motion setting', () => {
  it.each(SHELL_SLOTS)('names the %s in every page transition, outside any motion query, matching its component slot', (slot, sourcePath) => {
    const source = readFileSync(new URL(sourcePath, import.meta.url), 'utf8')
    expect(source).toContain(`data-slot="${slot}"`)
    const rule = pageRules.find((candidate) => candidate.selector.includes(`[data-slot='${slot}']`))
    expect(rule).toBeDefined()
    expect(rule!.body).toMatch(new RegExp(`view-transition-name:\\s*${slot};`))
    expect(motionGated(rule!)).toBe(false)
  })

  it('turns off the default cross-fade of every part of a page transition, outside any motion query', () => {
    const rule = pageRules.find((candidate) => candidate.selector.includes('::view-transition-group(*)'))
    expect(rule).toBeDefined()
    for (const part of ['::view-transition-group(*)', '::view-transition-old(*)', '::view-transition-new(*)']) expect(rule!.selector).toContain(part)
    expect(rule!.body).toMatch(/animation:\s*none;/)
    expect(motionGated(rule!)).toBe(false)
  })

  it('plays the page-out and page-in motion of the content and unmatched chrome only when motion is welcome', () => {
    for (const [part, name] of [
      ['::view-transition-old(root)', 'page-out'],
      ['::view-transition-new(root)', 'page-in'],
      ['::view-transition-old(*):only-child', 'page-out'],
      ['::view-transition-new(*):only-child', 'page-in'],
    ] as const) {
      const rule = pageRules.find((candidate) => candidate.selector.endsWith(part))
      expect(rule).toBeDefined()
      expect(rule!.body).toContain(name)
      expect(rule!.context.some((context) => context.includes('prefers-reduced-motion: no-preference'))).toBe(true)
    }
  })
})
