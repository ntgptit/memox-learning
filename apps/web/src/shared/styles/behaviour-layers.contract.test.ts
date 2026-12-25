import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./behaviour.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function positionContexts(source: string): string[][] {
  const stack: string[] = []
  const found: string[][] = []
  let head = ''
  for (const char of source) {
    if (char === '{') {
      stack.push(head.trim())
      head = ''
    } else if (char === '}') {
      stack.pop()
      head = ''
    } else if (char === ';') {
      if (/^\s*position\s*:/.test(head)) found.push([...stack])
      head = ''
    } else head += char
  }
  return found
}

describe('behaviour.css cascade', () => {
  const touch = positionContexts(css).filter(
    (context) => context.some((part) => part.startsWith('@media') && part.includes('pointer: coarse')) && !context.at(-1)!.includes('::'),
  )

  it('has the touch-target rule this guard is about', () => {
    expect(touch.length).toBeGreaterThan(0)
  })

  it('sets `position` for the pointer: coarse touch targets only inside a cascade layer', () => {
    for (const context of touch) expect(context.some((part) => part.startsWith('@layer'))).toBe(true)
  })
})

describe('behaviour.css touch layer covers the small controls of components/ui', () => {
  const layer = /:is\(([^)]*)\):not\(\[data-hit="none"\], \[data-hit="inline"\]\)::before/.exec(css)

  it.each(['[data-slot="button"]', 'a[data-slot="badge"]', 'button[data-slot="badge"]'])('includes %s', (selector) => {
    expect(layer).not.toBeNull()
    expect(layer![1]).toContain(selector)
  })
})

describe('behaviour.css keeps the toasts off the tab bar and off an open sheet on a phone', () => {
  const phone = css.indexOf('@media (width < 48rem) {')
  const rule = /body:has\(([^{]*sheet-content[^{]*)\)\s*\[data-slot='toast-viewport'\]\s*\{([^}]*)\}/.exec(css)

  it('has the rule, outside any cascade layer', () => {
    expect(rule).not.toBeNull()
    expect(phone).toBeGreaterThan(-1)
    const before = css.slice(0, phone)
    expect(before.split('{').length).toBe(before.split('}').length)
    const inside = css.slice(phone, rule!.index)
    expect(inside.split('{').length - inside.split('}').length).toBe(1)
  })

  it.each(['sheet-content', 'dialog-content', 'alert-dialog-content'])('reacts to an open %s', (slot) => {
    expect(rule![1]).toContain(`[data-slot='${slot}'][data-open]`)
  })

  it('keeps the toasts above the phone tab bar while it is shown, by the utility of the bars over the tabs (no number of its own)', () => {
    const tabs = /body:has\(\[data-chrome='tabs'\]\)\s*\[data-slot='toast-viewport'\]\s*\{([^}]*)\}/.exec(css)
    expect(tabs).not.toBeNull()
    expect(tabs!.index).toBeGreaterThan(phone)
    expect(tabs!.index).toBeLessThan(rule!.index)
    expect(tabs![1]?.trim()).toBe('@apply bottom-above-tabs;')
  })

  it('puts the viewport at the top', () => {
    expect(rule![2]).toMatch(/top:\s*calc\(env\(safe-area-inset-top\) \+ 1rem\)/)
    expect(rule![2]).toMatch(/bottom:\s*auto/)
  })
})

interface Declaration {
  property: string
  value: string
  context: string[]
}

function declarations(source: string): Declaration[] {
  const stack: string[] = []
  const found: Declaration[] = []
  let head = ''
  for (const char of source) {
    if (char === '{') {
      stack.push(head.trim())
      head = ''
    } else if (char === '}') {
      const last = /^\s*([-\w]+)\s*:([\s\S]*)$/.exec(head)
      if (last !== null && stack.length > 0) found.push({ property: last[1]!, value: last[2]!.trim(), context: [...stack] })
      stack.pop()
      head = ''
    } else if (char === ';') {
      const match = /^\s*([-\w]+)\s*:([\s\S]*)$/.exec(head)
      if (match !== null) found.push({ property: match[1]!, value: match[2]!.trim(), context: [...stack] })
      head = ''
    } else head += char
  }
  return found
}

const NO_PREFERENCE = '@media (prefers-reduced-motion: no-preference)'
const inLayer = (context: string[]) => context.some((part) => part.startsWith('@layer'))
const motionSafe = (context: string[]) => context.includes(NO_PREFERENCE)
const PAGE = ':root:active-view-transition-type(page)'

describe('behaviour.css motion tokens', () => {
  const tokens = new Map(declarations(css).filter((d) => d.property.startsWith('--')).map((d) => [d.property, d]))

  it.each([
    ['--duration-fast', '140ms'],
    ['--duration-base', '220ms'],
    ['--duration-slow', '320ms'],
  ])('sets %s to %s', (token, value) => {
    expect(tokens.get(token)?.value).toBe(value)
  })

  it.each(['--ease-spring-snappy', '--ease-out-expo', '--duration-fast', '--duration-base', '--duration-slow'])('declares %s on :root inside @layer base', (token) => {
    const declaration = tokens.get(token)
    expect(declaration).toBeDefined()
    expect(declaration!.context).toEqual(['@layer base', ':root'])
  })

  it.each(['--ease-spring-snappy', '--ease-out-expo'])('makes %s a timing function', (token) => {
    expect(tokens.get(token)?.value).toMatch(/^(cubic-bezier|linear)\(/)
  })
})

describe('behaviour.css motion utilities respect prefers-reduced-motion', () => {
  const all = declarations(css)
  const motion = all.filter((d) => d.context[0]?.startsWith('@utility motion-'))
  const utilities = new Set(motion.map((d) => d.context[0]))

  it.each(['@utility motion-card-lift', '@utility motion-sheet-enter', '@utility motion-sound-pulse'])('has %s', (utility) => {
    expect(utilities.has(utility)).toBe(true)
  })

  it('moves nothing outside @media (prefers-reduced-motion: no-preference)', () => {
    expect(motion.length).toBeGreaterThan(0)
    for (const declaration of motion) expect(motionSafe(declaration.context), `${declaration.context.join(' > ')} { ${declaration.property} }`).toBe(true)
  })

  it('times every motion utility by the shared tokens', () => {
    const timed = motion.filter((d) => d.property === 'transition' || d.property === 'animation' || d.property === 'transition-duration')
    expect(timed.length).toBeGreaterThan(0)
    for (const declaration of timed) expect(declaration.value).toMatch(/var\(--(duration|ease)-|\d+ms var\(--ease-/)
  })
})

describe('behaviour.css 3D hero slide utilities', () => {
  const all = declarations(css)
  const slide3d = all.filter((d) => d.context[0] === '@utility hero-slide-3d-obj' || d.context[0] === '@utility hero-slide-3d-words')

  it.each(['@utility hero-slide-3d-obj', '@utility hero-slide-3d-words'])('defines %s strictly inside prefers-reduced-motion: no-preference and settles current to transform: none', (utility) => {
    const own = slide3d.filter((d) => d.context[0] === utility)
    expect(own.length).toBeGreaterThan(0)
    for (const declaration of own) expect(motionSafe(declaration.context), `${declaration.context.join(' > ')} { ${declaration.property} }`).toBe(true)
    const transition = own.find((d) => d.property === 'transition')
    expect(transition?.value).toContain('var(--duration-slow) var(--ease-out-expo)')
    const before = own.find((d) => d.property === 'transform' && d.context.at(-1) === "[data-at='before'] &")
    const after = own.find((d) => d.property === 'transform' && d.context.at(-1) === "[data-at='after'] &")
    const current = own.find((d) => d.property === 'transform' && d.context.at(-1) === "[data-at='current'] &")
    expect(before?.value).toMatch(/^perspective\(70rem\) translate3d\(/)
    expect(after?.value).toMatch(/^perspective\(70rem\) translate3d\(/)
    expect(current?.value).toBe('none')
  })
})

describe('behaviour.css shared-element view transitions', () => {
  const all = declarations(css)
  const named = all.filter((d) => d.property === 'view-transition-name' && d.value.includes('--vt-object'))
  const objectGroup = all.filter((d) => d.context.at(-1)?.includes('(.object)'))

  it('turns every view transition off for reduced motion, typed or not, so the page swaps at once', () => {
    const REDUCE = '@media (prefers-reduced-motion: reduce)'
    const off = all.filter((d) => d.property === 'animation' && d.value === 'none' && d.context.includes(REDUCE))
    const selectors = off.flatMap((d) => d.context.at(-1)!.split(',').map((part) => part.trim()))
    expect(selectors).toEqual(expect.arrayContaining(['::view-transition-group(*)', '::view-transition-old(*)', '::view-transition-new(*)']))
    for (const declaration of off) expect(declaration.context).toEqual([REDUCE, declaration.context.at(-1)])
    const reduceMoves = all.filter((d) => d.context.includes(REDUCE) && /^animation/.test(d.property) && d.value !== 'none')
    expect(reduceMoves).toEqual([])
  })

  it('names an object only during a page transition, only without reduced motion, and inside a cascade layer', () => {
    expect(named).toHaveLength(1)
    const [rule] = named
    expect(rule!.value).toBe('var(--vt-object, none)')
    expect(rule!.context.at(-1)).toBe(`${PAGE} [data-vt-active]`)
    expect(motionSafe(rule!.context)).toBe(true)
    expect(inLayer(rule!.context)).toBe(true)
    expect(all.some((d) => d.property === 'view-transition-class' && d.value === 'object' && d.context.at(-1) === rule!.context.at(-1))).toBe(true)
  })

  it('morphs the object between its two places only without reduced motion, timed by the tokens', () => {
    expect(objectGroup.length).toBeGreaterThan(0)
    for (const declaration of objectGroup) expect(motionSafe(declaration.context)).toBe(true)
    const group = objectGroup.filter((d) => d.context.at(-1) === `${PAGE}::view-transition-group(.object)`)
    expect(group.map((d) => [d.property, d.value])).toEqual([
      ['animation', 'revert'],
      ['animation-duration', 'var(--duration-slow)'],
      ['animation-timing-function', 'var(--ease-out-expo)'],
    ])
  })

  it('fades an object that has no partner on the other page with the page, not over it', () => {
    const old = objectGroup.find((d) => d.context.at(-1) === `${PAGE}::view-transition-old(.object):only-child`)
    const fresh = objectGroup.find((d) => d.context.at(-1) === `${PAGE}::view-transition-new(.object):only-child`)
    expect(old?.value).toMatch(/^page-out /)
    expect(fresh?.value).toMatch(/^page-in var\(--duration-base\) var\(--ease-out-expo\)/)
  })

  it('keeps every page transition still by default, so reduced motion swaps the page at once without a cross-fade', () => {
    const still = all.find((d) => d.property === 'animation' && d.value === 'none' && d.context.at(-1)?.includes(`${PAGE}::view-transition-group(*)`))
    expect(still).toBeDefined()
    expect(still!.context.at(-1)).toContain(`${PAGE}::view-transition-old(*)`)
    expect(still!.context.at(-1)).toContain(`${PAGE}::view-transition-new(*)`)
    expect(still!.context.some((part) => part.includes('prefers-reduced-motion'))).toBe(false)
    const moving = all.filter((d) => d.property === 'animation' && d.context.at(-1)?.startsWith(PAGE) && d.value !== 'none')
    expect(moving.length).toBeGreaterThan(0)
    for (const declaration of moving) expect(motionSafe(declaration.context)).toBe(true)
  })

  it.each([
    ['top-bar', 'top-bar'],
    ['phone-bar', 'phone-bar'],
    ['tab-bar', 'tab-bar'],
    ['sidebar-container', 'sidebar-container'],
    ['admin-header', 'admin-header'],
  ])('keeps the %s still across a page transition', (slot, name) => {
    const rule = all.find((d) => d.property === 'view-transition-name' && d.value === name)
    expect(rule?.context.at(-1)).toBe(`${PAGE} [data-slot='${slot}']`)
    expect(rule!.context.some((part) => part.includes('prefers-reduced-motion'))).toBe(false)
  })
})
