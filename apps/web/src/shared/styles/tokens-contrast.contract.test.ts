import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const css = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function tokensOf(selector: string): Map<string, string> {
  const tokens = new Map<string, string>()
  for (const block of css.matchAll(/(?:^|\n)([^{}@\n][^{}]*?)\s*\{([^{}]*)\}/g)) {
    const selectors = block[1]!.split(',').map((part) => part.trim())
    if (!selectors.includes(selector)) continue
    for (const match of block[2]!.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) tokens.set(match[1]!, match[2]!.trim())
  }
  if (tokens.size === 0) throw new Error(`no ${selector} block`)
  return tokens
}

type Rgba = [number, number, number, number]

function oklchToRgba(l: number, c: number, h: number, a: number): Rgba {
  const rad = (h * Math.PI) / 180
  const okA = c * Math.cos(rad)
  const okB = c * Math.sin(rad)
  const l_ = l + 0.3963377774 * okA + 0.2158037573 * okB
  const m_ = l - 0.1055613458 * okA - 0.0638541728 * okB
  const s_ = l - 0.0894841775 * okA - 1.291485548 * okB
  const l3 = l_ ** 3
  const m3 = m_ ** 3
  const s3 = s_ ** 3
  const encode = (linear: number) => {
    const clamped = Math.max(0, Math.min(1, linear))
    const srgb = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055
    return srgb * 255
  }
  return [
    encode(4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3),
    encode(-1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3),
    encode(-0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3),
    a,
  ]
}

function parse(value: string): Rgba {
  const hex = /^#([0-9a-f]{6})$/i.exec(value)
  if (hex) return [0, 2, 4].map((at) => parseInt(hex[1]!.slice(at, at + 2), 16)).concat(1) as Rgba
  const rgb = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(value)
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] === undefined ? 1 : Number(rgb[4])]
  const oklch = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/.exec(value)
  if (oklch) return oklchToRgba(Number(oklch[1]), Number(oklch[2]), Number(oklch[3]), oklch[4] === undefined ? 1 : Number(oklch[4]))
  throw new Error(`not a colour: ${value}`)
}

function over([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba {
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1]
}

function luminance([r, g, b]: Rgba): number {
  const channel = (value: number) => {
    const c = value / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

function contrast(text: Rgba, ground: Rgba): number {
  const [light, dark] = [luminance(text), luminance(ground)].sort((a, b) => b - a)
  return (light! + 0.05) / (dark! + 0.05)
}

function oklab([r, g, b]: Rgba): [number, number, number] {
  const linear = (value: number) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const [lr, lg, lb] = [linear(r), linear(g), linear(b)]
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb)
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb)
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

function deltaE(a: Rgba, b: Rgba): number {
  const [p, q] = [oklab(a), oklab(b)]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100
}

const PAIRS: readonly (readonly [string, string, string])[] = [
  ['foreground', 'background', 'background'],
  ['foreground', 'card', 'card'],
  ['muted-foreground', 'background', 'background'],
  ['muted-foreground', 'card', 'card'],
  ['muted-foreground', 'secondary', 'background'],
  ['subtle-foreground', 'background', 'background'],
  ['subtle-foreground', 'secondary', 'background'],
  ['primary-foreground', 'primary', 'background'],
  ['link', 'background', 'background'],
  ['link', 'card', 'card'],
  ['accent-foreground', 'accent', 'background'],
  ['accent-foreground', 'accent', 'card'],
  ['muted-foreground', 'accent', 'background'],
  ['muted-foreground', 'pillar-exam', 'background'],
  ['accent-foreground', 'pillar-exam', 'background'],
  ['destructive', 'background', 'background'],
  ['destructive', 'destructive-muted', 'background'],
  ['destructive-foreground', 'destructive', 'background'],
  ['success', 'background', 'background'],
  ['success', 'success-muted', 'background'],
  ['success-foreground', 'success', 'background'],
  ['sidebar-foreground', 'sidebar', 'sidebar'],
  ['sidebar-accent-foreground', 'sidebar-accent', 'sidebar'],
  ...['vocab', 'exam', 'story', 'class', 'progress', 'award'].map((pillar) => [`pillar-${pillar}-foreground`, `pillar-${pillar}`, 'background'] as const),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((box) => [`srs-box-${box}-foreground`, `srs-box-${box}`, 'background'] as const),
  ['object-foreground', 'object', 'object'],
  ['object-muted-foreground', 'object', 'object'],
]

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('the %s tokens reach AA for text', (_mode, selector) => {
  const own = tokensOf(selector)
  const light = tokensOf(':root')
  const value = (name: string) => own.get(name) ?? light.get(name) ?? '#000000'
  const colour = (name: string) => parse(value(name))

  it.each(PAIRS)('%s on %s', (text, ground, surface) => {
    const base = colour(surface)
    const fill = over(colour(ground), base)
    expect(contrast(over(colour(text), fill), fill)).toBeGreaterThanOrEqual(4.5)
  })
})

const GRAPHIC_PAIRS: readonly (readonly [string, string])[] = [
  ['logo', 'background'],
  ['logo', 'sidebar'],
]

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('the %s logo reaches 3:1 on its grounds', (_mode, selector) => {
  const own = tokensOf(selector)
  const colour = (name: string) => parse(own.get(name) ?? '#000000')

  it.each(GRAPHIC_PAIRS)('%s on %s', (graphic, ground) => {
    expect(own.has(graphic)).toBe(true)
    expect(contrast(colour(graphic), colour(ground))).toBeGreaterThanOrEqual(3)
  })
})

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('the %s ring of an empty box segment reaches 3:1', (_mode, selector) => {
  const own = tokensOf(selector)
  const light = tokensOf(':root')
  const colour = (name: string) => parse(own.get(name) ?? light.get(name) ?? '#000000')

  it.each(['background', 'card', 'secondary'])('on %s', (ground) => {
    expect(contrast(colour('subtle-foreground'), colour(ground))).toBeGreaterThanOrEqual(3)
  })
})

describe('the paper scope of the objects (SC12)', () => {
  it('takes the light colour tokens again inside a dark page', () => {
    const paper = tokensOf('.scheme-paper')
    const light = tokensOf(':root')
    for (const name of ['foreground', 'muted-foreground', 'primary', 'link', 'border', 'pillar-exam', 'pillar-exam-foreground']) expect(paper.get(name), name).toBe(light.get(name))
  })
})

const PILLARS = ['vocab', 'exam', 'story', 'class', 'progress', 'award'] as const

describe('the pillar chips and icon tiles in dark mode (DESIGN.md "Màu nhận ra trụ cột", owner 2026-12-10, 24.N1)', () => {
  const dark = tokensOf('.dark')
  const light = tokensOf(':root')

  it.each(PILLARS)('%s has its own dark pair, not the light paper', (pillar) => {
    for (const name of [`pillar-${pillar}`, `pillar-${pillar}-foreground`]) {
      expect(dark.get(name), name).toBeDefined()
      expect(dark.get(name), name).not.toBe(light.get(name))
    }
  })

  it.each(PILLARS)('%s chip text reaches AA on its dark ground, on the page and on a card', (pillar) => {
    const ground = parse(dark.get(`pillar-${pillar}`) ?? '#ffffff')
    const text = parse(dark.get(`pillar-${pillar}-foreground`) ?? '#ffffff')
    for (const surface of ['background', 'card']) {
      const fill = over(ground, parse(dark.get(surface)!))
      expect(contrast(text, fill)).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('the tab label of the phone tab bar (defect 2026-12-10-tab-label-cut-at-large-text)', () => {
  it('grows with the text size up to 14 px only, so "Luyện thi" stays whole in a 72 px tab at 360', () => {
    const start = css.indexOf('@utility type-tab {')
    const body = css.slice(start, css.indexOf('}', start))
    expect(body).toMatch(/font-size:\s*min\(0\.75rem,\s*14px\);/)
  })
})

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('the %s edge of a field reaches 3:1 on the page', (_mode, selector) => {
  const own = tokensOf(selector)

  it('--field-edge on --background', () => {
    expect(own.has('field-edge')).toBe(true)
    expect(contrast(parse(own.get('field-edge')!), parse(own.get('background')!))).toBeGreaterThanOrEqual(3)
  })
})

describe('the dark stage of the Learn hero (DESIGN.md "Màu", owner 2026-12-12), checked here since verify:screen does not measure over a gradient', () => {
  const root = tokensOf(':root')
  const dark = tokensOf('.dark')
  const stage = tokensOf('.scheme-stage')
  const resolve = (name: string): string => {
    const value = stage.get(name) ?? dark.get(name) ?? root.get(name)
    if (value === undefined) throw new Error(`no --${name}`)
    const reference = /^var\(--([a-z0-9-]+)\)$/.exec(value)
    return reference ? resolve(reference[1]!) : value
  }
  const colour = (name: string) => parse(resolve(name))
  const base = colour('stage')
  const GROUNDS: readonly (readonly [string, Rgba])[] = [
    ['the stage', base],
    ['its cool glow', over(colour('stage-glow'), base)],
    ['its brand glow', over(colour('stage-glow-brand'), base)],
    ['its exam glow', over(colour('stage-glow-exam'), base)],
    ['its story glow', over(colour('stage-glow-story'), base)],
    ['its class glow', over(colour('stage-glow-class'), base)],
  ]

  it.each(GROUNDS)('keeps the text at AA on %s', (_ground, ground) => {
    for (const text of ['foreground', 'muted-foreground']) expect(contrast(colour(text), ground), text).toBeGreaterThanOrEqual(4.5)
  })

  it.each(GROUNDS)('keeps destructive buttons at AA on %s', (_ground, ground) => {
    const fill = over(colour('card'), ground)
    expect(contrast(colour('destructive'), fill)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(GROUNDS)('shows the pills, the outline buttons and the loading blocks on %s, with readable text', (_ground, ground) => {
    const fill = over(colour('card'), ground)
    const edge = over(colour('input'), ground)
    expect(Math.max(contrast(fill, ground), contrast(edge, ground))).toBeGreaterThanOrEqual(1.1)
    expect(contrast(over(colour('chip'), ground), ground), 'chip').toBeGreaterThanOrEqual(1.1)
    expect(contrast(colour('foreground'), fill)).toBeGreaterThanOrEqual(4.5)
  })

  it.each(GROUNDS)('shows the progress track on %s, and the filled part on the track', (_ground, ground) => {
    const track = over(colour('rail'), ground)
    expect(contrast(track, ground), 'track').toBeGreaterThanOrEqual(1.8)
    expect(contrast(colour('rail-fill'), track)).toBeGreaterThanOrEqual(3)
    expect(contrast(colour('rail-fill-story'), track), 'rail-fill-story').toBeGreaterThanOrEqual(3)
  })

  it.each(GROUNDS)('shows the focus ring clearly on %s', (_ground, ground) => {
    expect(contrast(colour('ring'), ground), 'stage ring').toBeGreaterThanOrEqual(3)
  })

  it('stands apart from the dark page by its own colour, as any surface must (ΔEok 5, scripts/verify-screen-surface.mjs)', () => {
    expect(deltaE(base, parse(dark.get('background')!))).toBeGreaterThanOrEqual(5)
  })

  it('comes after the .dark blocks, so the band that carries both classes takes the stage values', () => {
    expect(css.indexOf('\n.scheme-stage {')).toBeGreaterThan(css.lastIndexOf('\n.dark {'))
  })
})

describe('the glow of the primary button (DESIGN.md "Nút", defect 2026-12-10-auth-field-faint-and-button-glow-dark)', () => {
  const theme = css.slice(css.indexOf('@theme {'))
  const alpha = (value: string | undefined) => parse(value ?? '#000000')[3]

  it('draws its coloured halo from --primary-glow and --primary-glow-lg, so each mode sets its own', () => {
    expect(theme).toMatch(/--shadow-primary:[^;]*var\(--primary-glow\)/)
    expect(theme).toMatch(/--shadow-primary-lg:[^;]*var\(--primary-glow-lg\)/)
  })

  it('keeps the brand colour of the light halo, softened from the concept (owner 2026-12-10)', () => {
    const light = tokensOf(':root')
    expect(light.get('primary-glow')).toBe('rgb(91 63 228 / 0.35)')
    expect(light.get('primary-glow-lg')).toBe('rgb(91 63 228 / 0.45)')
  })

  it.each(['primary-glow', 'primary-glow-lg'])('%s is at most 0.45 alpha in light mode', (name) => {
    expect(alpha(tokensOf(':root').get(name))).toBeLessThanOrEqual(0.45)
  })

  it.each(['primary-glow', 'primary-glow-lg'])('%s is at most 0.35 alpha in dark mode', (name) => {
    expect(alpha(tokensOf('.dark').get(name))).toBeLessThanOrEqual(0.35)
  })
})

describe('violet text', () => {
  const srcDir = fileURLToPath(new URL('../../', import.meta.url))
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name)) : [join(dir, entry.name)]))

  it('takes the text token link: primary is the button fill, under AA as text on the dark page, so it only tints an icon (aria-hidden on the same line)', () => {
    const dark = tokensOf('.dark')
    expect(contrast(parse(dark.get('primary')!), parse(dark.get('background')!))).toBeLessThan(4.5)
    expect(contrast(parse(dark.get('link')!), parse(dark.get('background')!))).toBeGreaterThanOrEqual(4.5)
    const offenders = files(srcDir)
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, index) => (/\btext-primary\b(?!-)/.test(line) && !line.includes('aria-hidden') ? [`${relative(srcDir, file)}:${index + 1}: ${line.trim().slice(0, 120)}`] : [])),
      )
    expect(offenders).toEqual([])
  })
})

describe('the browser and system colours of the shell follow the current tokens', () => {
  const webRoot = fileURLToPath(new URL('../../../', import.meta.url))
  const read = (file: string) => readFileSync(join(webRoot, file), 'utf8')
  const themeColour = (scheme: 'light' | 'dark') => {
    const meta = new RegExp(`<meta name="theme-color" content="(#[0-9a-f]{6})" media="\\(prefers-color-scheme: ${scheme}\\)" />`, 'i').exec(read('index.html'))
    return meta?.[1]?.toLowerCase()
  }

  it.each([
    ['light', ':root'],
    ['dark', '.dark'],
  ] as const)('the %s theme-color of index.html is --background of %s', (scheme, selector) => {
    expect(themeColour(scheme)).toBe(tokensOf(selector).get('background'))
  })

  it('the installed app manifest takes the light --background', () => {
    const background = tokensOf(':root').get('background')
    const config = read('vite.config.ts')
    expect(/background_color: '(#[0-9a-f]{6})'/i.exec(config)?.[1]).toBe(background)
    expect(/theme_color: '(#[0-9a-f]{6})'/i.exec(config)?.[1]).toBe(background)
  })

  it('the review reminder icon of the native app is tinted with the light --primary', () => {
    expect(/iconColor: '(#[0-9a-f]{6})'/i.exec(read('capacitor.config.ts'))?.[1]).toBe(tokensOf(':root').get('primary'))
  })
})

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('the %s depth tokens of the three surface tiers (DESIGN.md "Sàn chất lượng", Q29.1, M29 29.2)', (_mode, selector) => {
  const own = tokensOf(selector)
  const light = tokensOf(':root')
  const resolve = (name: string): string => {
    const value = own.get(name) ?? light.get(name)
    if (value === undefined) throw new Error(`no --${name}`)
    const reference = /^var\(--([a-z0-9-]+)\)$/.exec(value)
    return reference ? resolve(reference[1]!) : value
  }
  const colour = (name: string) => parse(resolve(name))

  it('keeps the canvas on the page colour and the paper on the object colour, declared again in each mode so a nested scope resolves its own', () => {
    expect(own.get('surface-canvas')).toBe('var(--background)')
    expect(own.get('surface-paper')).toBe('var(--object)')
    expect(resolve('surface-canvas')).toBe(resolve('background'))
  })

  it.each([
    ['foreground', 'surface-raised'],
    ['muted-foreground', 'surface-raised'],
    ['foreground', 'segment-on'],
    ['muted-foreground', 'chip'],
    ['object-foreground', 'surface-paper'],
    ['object-muted-foreground', 'surface-paper'],
  ])('%s on %s reaches AA', (text, ground) => {
    expect(contrast(colour(text), colour(ground))).toBeGreaterThanOrEqual(4.5)
  })

  it.each([
    ['accent-foreground', 'accent'],
    ['success', 'success-muted'],
    ['destructive', 'destructive-muted'],
  ])('%s on the see-through %s reaches AA on the canvas, the raised tier, a card and a muted band', (text, tint) => {
    for (const surface of ['surface-canvas', 'surface-raised', 'card', 'muted']) {
      const fill = over(colour(tint), colour(surface))
      expect(contrast(over(colour(text), fill), fill), surface).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(['surface-canvas', 'surface-raised', 'card', 'secondary'])('the field edge reaches 3:1 on %s', (ground) => {
    expect(contrast(colour('field-edge'), colour(ground))).toBeGreaterThanOrEqual(3)
  })

  it('lifts the raised tier off the canvas, by colour in dark mode and by its shadow in light mode', () => {
    const apart = Math.max(contrast(colour('surface-raised'), colour('surface-canvas')), deltaE(colour('surface-raised'), colour('surface-canvas')) >= 5 ? Infinity : 0)
    if (selector === '.dark') expect(apart).toBeGreaterThanOrEqual(1.1)
    else expect(resolve('surface-raised')).toBe(resolve('background'))
  })

  it.each(['surface-canvas', 'surface-raised'])('keeps a chip and the tab groove seen on %s', (ground) => {
    expect(contrast(colour('chip'), colour(ground))).toBeGreaterThanOrEqual(1.1)
  })

  it('shows the chosen tab apart from its groove (1.1:1, scripts/verify-screen-surface.mjs)', () => {
    expect(contrast(colour('segment-on'), colour('chip'))).toBeGreaterThanOrEqual(1.1)
  })

  it('lights the top edge with a see-through white, faint in dark mode', () => {
    const edge = /^inset 0 1px 0 (rgb\([^)]*\))$/.exec(resolve('edge-specular'))
    expect(edge).not.toBeNull()
    const [r, g, b, a] = parse(edge![1]!)
    expect([r, g, b]).toEqual([255, 255, 255])
    expect(a).toBeLessThanOrEqual(selector === '.dark' ? 0.1 : 0.8)
  })

  it('keeps the ink of the shadows soft, so depth does not turn into noise', () => {
    expect(parse(resolve('shadow-ink'))[3]).toBeLessThanOrEqual(selector === '.dark' ? 0.32 : 0.08)
    expect(parse(resolve('shadow-ink-deep'))[3]).toBeLessThanOrEqual(selector === '.dark' ? 0.5 : 0.14)
    expect(parse(resolve('field-inset'))[3]).toBeLessThanOrEqual(selector === '.dark' ? 0.3 : 0.08)
  })
})

describe('the layered shadows of the depth system (Q29.1, M29 29.2)', () => {
  const theme = css.slice(css.indexOf('@theme {'))
  const shadow = (name: string) => new RegExp(`--${name}:([^;]*);`).exec(theme)?.[1] ?? ''

  it.each(['shadow-card-rest', 'shadow-card-hover', 'shadow-paper-lift', 'shadow-popover-elevated', 'shadow-segment-on'])('%s stacks at least three layers tinted by the ink tokens', (name) => {
    const layers = shadow(name).split(/,(?![^(]*\))/)
    expect(layers.length).toBeGreaterThanOrEqual(3)
    expect(shadow(name)).toMatch(/var\(--shadow-ink(-deep)?\)/)
    expect(shadow(name)).not.toMatch(/#|rgb\(/)
  })

  it.each(['shadow-card-rest', 'shadow-card-hover', 'shadow-popover-elevated', 'shadow-segment-on'])('%s carries the specular top edge', (name) => {
    expect(shadow(name)).toMatch(/var\(--edge-specular\)/)
  })

  it('reaches further on hover than at rest', () => {
    const reach = (name: string) => Math.max(...[...shadow(name).matchAll(/ (\d+)px (-?\d+)px var/g)].map((match) => Number(match[1])))
    expect(reach('shadow-card-hover')).toBeGreaterThan(reach('shadow-card-rest'))
  })

  it('lights the top edge of the primary button with --primary-specular', () => {
    expect(shadow('shadow-primary')).toMatch(/inset 0 1px 0 var\(--primary-specular\)/)
    expect(shadow('shadow-primary-lg')).toMatch(/inset 0 1px 0 var\(--primary-specular\)/)
  })

  it('registers each surface colour for the bg-* classes', () => {
    for (const name of ['surface-canvas', 'surface-tint', 'surface-raised', 'surface-paper', 'segment-on', 'scrim', 'rail-fill-soft', 'deck-paper-1', 'deck-paper-2', 'deck-paper-3', 'deck-paper-4']) {
      expect(css).toContain(`--color-${name}: var(--${name});`)
    }
  })
})

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('the %s M30 home surface, progress and deck paper tokens', (_mode, selector) => {
  const own = tokensOf(selector)
  const light = tokensOf(':root')
  const paper = tokensOf('.scheme-paper')
  const colour = (name: string) => parse(own.get(name) ?? light.get(name) ?? '#000000')

  it('separates --surface-raised from --surface-tint so elevated Bento cards lift off the tinted backdrop', () => {
    expect(contrast(colour('surface-raised'), colour('surface-tint'))).toBeGreaterThanOrEqual(1.1)
  })

  it.each(['foreground', 'muted-foreground', 'link'])('keeps %s at AA on --surface-tint', (text) => {
    expect(contrast(colour(text), colour('surface-tint'))).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps --rail-fill-soft at 3:1 against --rail for two-layer progress bars', () => {
    expect(contrast(colour('rail-fill-soft'), colour('rail'))).toBeGreaterThanOrEqual(3)
  })

  it.each(['deck-paper-1', 'deck-paper-2', 'deck-paper-3', 'deck-paper-4'])('keeps ink, vocab ink, pair chip and due badge at AA on %s inside .scheme-paper', (name) => {
    const tone = parse(paper.get(name)!)
    const objectFill = colour('object')
    const chipBg = over([objectFill[0], objectFill[1], objectFill[2], 0.8], tone)
    expect(contrast(parse(light.get('object-foreground')!), tone)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(parse(paper.get('pillar-vocab-foreground')!), tone)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(parse(light.get('object-muted-foreground')!), chipBg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(parse(paper.get('link')!), objectFill)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('the 5 Ebook tiers, 6 Story bindings, and 3 DeckCover roles (.scheme-paper + actual binding/tier surfaces)', () => {
  const light = tokensOf(':root')
  const dark = tokensOf('.dark')
  const paper = tokensOf('.scheme-paper')
  const colour = (map: Map<string, string>, name: string) => parse(map.get(name) ?? light.get(name)!)
  const utilityBody = (name: string) => {
    const match = new RegExp(`@utility\\s+${name}\\s*\\{([\\s\\S]*?)\\n\\}`).exec(css)
    return match?.[1] ?? ''
  }
  const propOf = (body: string, prop: string) => {
    const match = new RegExp(`(?:^|;|\\s)${prop}:\\s*([^;]+);`).exec(body)
    return match?.[1]?.trim()
  }

  it('keeps DeckCover vocab ink and frosted pills at AAA on light-paper surfaces in both light and dark modes', () => {
    const vocabBg = colour(paper, 'pillar-vocab')
    const vocabInk = colour(paper, 'pillar-vocab-foreground')
    expect(contrast(vocabInk, vocabBg)).toBeGreaterThanOrEqual(7)
    for (const objectFill of [colour(light, 'object'), colour(dark, 'object')]) {
      const pill = over([objectFill[0], objectFill[1], objectFill[2], 0.9], vocabBg)
      expect(contrast(vocabInk, pill)).toBeGreaterThanOrEqual(7)
    }
  })

  it.each(['beginner', 'intermediate', 'advanced', 'topik', 'default'] as const)('keeps Ebook tier %s board ink and level pill at AA/AAA', (tier) => {
    const body = utilityBody(`book-tier-${tier}`)
    const board = parse(propOf(body, '--eb-board')!)
    const tint = parse(propOf(body, '--eb-tint')!)
    const ink = parse(propOf(body, '--eb-ink')!)
    const titleInk = colour(light, 'object-foreground')
    expect(contrast(titleInk, board)).toBeGreaterThanOrEqual(12)
    expect(contrast(ink, tint)).toBeGreaterThanOrEqual(4.5)
  })

  it('keeps all 6 StoryBook bindings readable at AA/AAA on their actual painted surfaces and over uploaded covers', () => {
    const titleInk = colour(light, 'object-foreground')
    const pairs: readonly [string, string, string][] = [
      ['tome title', propOf(utilityBody('book-bind-tome'), 'color')!, '#102c34'],
      ['tome pill', propOf(utilityBody('book-bind-tome-pill'), 'color')!, '#102c34'],
      ['paperback title', propOf(utilityBody('book-bind-paperback'), 'color')!, propOf(utilityBody('book-bind-paperback'), 'background-color')!],
      ['paperback pill', propOf(utilityBody('book-bind-paperback-pill'), 'color')!, propOf(utilityBody('book-bind-paperback-pill'), 'background-color')!],
      ['journal patch', propOf(utilityBody('book-bind-journal-patch'), 'color')!, propOf(utilityBody('book-bind-journal-patch'), 'background-color')!],
      ['journal pill', propOf(utilityBody('book-bind-journal-pill'), 'color')!, propOf(utilityBody('book-bind-journal-pill'), 'background-color')!],
      ['stab slip', propOf(utilityBody('book-bind-stab-slip'), 'color')!, propOf(utilityBody('book-bind-stab-slip'), 'background-color')!],
      ['stab pill', propOf(utilityBody('book-bind-stab-pill'), 'color')!, '#fbf3e4'],
      ['obi band', propOf(utilityBody('book-bind-obi-band'), 'color')!, propOf(utilityBody('book-bind-obi-band'), 'background-color')!],
      ['obi pill', propOf(utilityBody('book-bind-obi-pill'), 'color')!, '#fbf5e8'],
      ['slipcase title', propOf(utilityBody('book-bind-slipcase-box'), 'color')!, '#b83b24'],
      ['slipcase pill', propOf(utilityBody('book-bind-slipcase-pill'), 'color')!, propOf(utilityBody('book-bind-slipcase-pill'), 'background-color')!],
    ]
    for (const [label, fg, bg] of pairs) expect(contrast(parse(fg), parse(bg)), label).toBeGreaterThanOrEqual(4.5)
    for (const objectFill of [colour(light, 'object'), colour(dark, 'object')]) {
      const onWhite = over([objectFill[0], objectFill[1], objectFill[2], 0.9], [255, 255, 255, 1])
      const onBlack = over([objectFill[0], objectFill[1], objectFill[2], 0.9], [0, 0, 0, 1])
      expect(contrast(titleInk, onWhite)).toBeGreaterThanOrEqual(7)
      expect(contrast(titleInk, onBlack)).toBeGreaterThanOrEqual(7)
    }
    expect(utilityBody('shadow-book-lift')).not.toContain('box-shadow:')
  })

  it('keeps dark accent badges at AA over dark raised Bento surfaces and forbids opacity modifiers on custom @utility bg-* classes', () => {
    const raised = colour(dark, 'surface-raised')
    const accentBg = over(colour(dark, 'accent'), raised)
    expect(contrast(colour(dark, 'accent-foreground'), accentBg)).toBeGreaterThanOrEqual(4.5)

    const srcDir = fileURLToPath(new URL('../../', import.meta.url))
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]))
    const offenders = walk(srcDir)
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, index) => (/\bbg-(?:stage|spotlight)\/\d+/.test(line) ? [`${relative(srcDir, file)}:${index + 1}: ${line.trim().slice(0, 120)}`] : [])),
      )
    expect(offenders).toEqual([])
  })
})

describe('the drop shadow tokens', () => {
  const source = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8')

  it('give each --drop-shadow-* token one shadow, since Tailwind wraps the whole value in a single drop-shadow() and a list there drops the filter', () => {
    const tokens = [...source.matchAll(/--drop-shadow-[\w-]+:\s*([^;]+);/g)].map((match) => match[1]!.replace(/\([^()]*\)/g, ''))
    for (const value of tokens) expect(value).not.toContain(',')
  })

  it('draws the class ticket with its own filter utilities of several drop shadows', () => {
    const flat = source.replace(/\s+/g, ' ')
    for (const name of ['ticket-shadow', 'ticket-shadow-lifted']) expect(flat).toContain(`@utility ${name} { filter: drop-shadow(`)
  })
})

describe('the 9-box SRS maturity spectrum and sepia reader scheme (CMN-01)', () => {
  const light = tokensOf(':root')
  const dark = tokensOf('.dark')
  const sepia = tokensOf('.scheme-sepia')

  it('registers all 9 SRS box pairs in @theme inline with distinct dark values', () => {
    for (const box of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
      expect(css).toContain(`--color-srs-box-${box}: var(--srs-box-${box});`)
      expect(css).toContain(`--color-srs-box-${box}-foreground: var(--srs-box-${box}-foreground);`)
      expect(dark.get(`srs-box-${box}`)).toBeDefined()
      expect(dark.get(`srs-box-${box}`)).not.toBe(light.get(`srs-box-${box}`))
    }
  })

  it('gives .scheme-sepia archival Hanji paper contrast (> 12:1 ink, AA muted/link, 3:1 rail-fill-story and field-edge)', () => {
    const bg = parse(sepia.get('background')!)
    const raised = parse(sepia.get('surface-raised')!)
    const fg = parse(sepia.get('foreground')!)
    const muted = parse(sepia.get('muted-foreground')!)
    const link = parse(sepia.get('link')!)
    const rail = parse(sepia.get('rail')!)
    const storyFill = parse(sepia.get('rail-fill-story')!)
    const fieldEdge = parse(sepia.get('field-edge')!)
    expect(contrast(fg, bg)).toBeGreaterThan(12)
    expect(contrast(fg, raised)).toBeGreaterThan(12)
    expect(contrast(muted, bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(muted, raised)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(link, bg)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(storyFill, rail)).toBeGreaterThanOrEqual(3)
    expect(contrast(fieldEdge, bg)).toBeGreaterThanOrEqual(3)
    expect(css.indexOf('\n.scheme-sepia {')).toBeGreaterThan(css.lastIndexOf('\n.dark {'))
  })
})
