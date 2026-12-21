import { describe, expect, it } from 'vitest'

import { buttonVariants } from './button'

describe('buttonVariants', () => {
  it('gives the outline button its input-coloured edge, not the base transparent one', () => {
    const classes = buttonVariants({ variant: 'outline' }).split(' ')
    expect(classes).toContain('border-input')
    expect(classes).not.toContain('border-transparent')
  })

  it('gives the destructive button its own edge', () => {
    expect(buttonVariants({ variant: 'destructive' }).split(' ')).not.toContain('border-transparent')
  })

  it('keeps the transparent edge of a button without one, and merges a layout class passed in', () => {
    const classes = buttonVariants({ variant: 'default', className: 'mt-2 w-fit' }).split(' ')
    expect(classes).toContain('border-transparent')
    expect(classes).toEqual(expect.arrayContaining(['mt-2', 'w-fit']))
  })

  it('moves a pressed button only when motion is allowed, so prefers-reduced-motion keeps it still', () => {
    const classes = buttonVariants({ variant: 'default' }).split(' ')
    const moving = classes.filter((name) => /(^|:)(translate-|scale-)/.test(name))
    expect(moving.length).toBeGreaterThan(0)
    for (const name of moving) expect(name.startsWith('motion-safe:'), name).toBe(true)
  })

  it('keeps the inset edge of the secondary button while it is pressed without a hover', () => {
    const classes = buttonVariants({ variant: 'secondary' }).split(' ')
    expect(classes).toEqual(expect.arrayContaining(['active:inset-ring', 'active:inset-ring-accent-foreground/30']))
  })
})
