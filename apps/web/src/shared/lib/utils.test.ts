/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { cn } from './utils'

describe('cn', () => {
  it('joins conditional class names and lets the last of two conflicting utilities win', () => {
    expect(cn('px-5', false, undefined, ['text-sm', { 'font-semibold': true, hidden: false }])).toBe('px-5 text-sm font-semibold')
    expect(cn('px-5 text-sm', 'px-2')).toBe('text-sm px-2')
    expect(cn('rounded-full', 'rounded-xs')).toBe('rounded-xs')
  })

  describe('the card text sizes that follow the learner (text-scaled-*)', () => {
    it('stay next to a text colour, whatever the order', () => {
      expect(cn('text-scaled-card-word', 'text-primary')).toBe('text-scaled-card-word text-primary')
      expect(cn('text-primary', 'text-scaled-sm')).toBe('text-primary text-scaled-sm')
      expect(cn('text-primary', 'text-scaled-base', 'text-muted-foreground')).toBe('text-scaled-base text-muted-foreground')
    })

    it('conflict with a font size and with each other', () => {
      expect(cn('text-sm', 'text-scaled-base')).toBe('text-scaled-base')
      expect(cn('text-scaled-sm', 'text-base')).toBe('text-base')
      expect(cn('text-scaled-xl', 'text-scaled-lg')).toBe('text-scaled-lg')
    })

    it('keep a line height set before them: the utilities read it (--tw-leading), they do not reset it', () => {
      expect(cn('font-sans leading-snug', 'text-scaled-xl')).toBe('font-sans leading-snug text-scaled-xl')
      expect(cn('text-scaled-base leading-snug', 'hyphens-auto')).toBe('text-scaled-base leading-snug hyphens-auto')
    })
  })

  it('treats rounded-box (index.css --radius-box, 24.2p) as a radius step', () => {
    expect(cn('rounded-3xl', 'rounded-box')).toBe('rounded-box')
    expect(cn('rounded-box', 'rounded-full')).toBe('rounded-full')
    expect(cn('rounded-3xl md:rounded-box')).toBe('rounded-3xl md:rounded-box')
  })

  it('keeps bg-stage alongside a pillar stage glow modifier while deduplicating glow modifiers', () => {
    expect(cn('bg-stage', 'bg-stage-exam')).toBe('bg-stage bg-stage-exam')
    expect(cn('bg-stage', 'bg-stage-story')).toBe('bg-stage bg-stage-story')
    expect(cn('bg-stage', 'bg-stage-class')).toBe('bg-stage bg-stage-class')
    expect(cn('bg-stage-exam', 'bg-stage-story')).toBe('bg-stage-story')
  })

  it('still tells the colour and font tokens of the theme from sizes and weights', () => {
    expect(cn('bg-primary/10', 'bg-card')).toBe('bg-card')
    expect(cn('text-primary', 'text-xs')).toBe('text-primary text-xs')
    expect(cn('text-primary', 'text-destructive')).toBe('text-destructive')
    expect(cn('font-display', 'font-medium')).toBe('font-display font-medium')
    expect(cn('font-sans', 'font-display')).toBe('font-display')
  })
})

describe('cn knows every text-scaled-* utility of behaviour.css', () => {
  const behaviour = readFileSync(fileURLToPath(new URL('../styles/behaviour.css', import.meta.url)), 'utf8')
  const scaledUtilities = [...behaviour.matchAll(/^@utility (text-scaled-[a-z-]+) \{/gm)].map((match) => match[1]!)

  it('finds them (guards against a silently empty parse)', () => {
    expect(scaledUtilities.length).toBeGreaterThanOrEqual(5)
  })

  it.each(scaledUtilities)('"%s" is a font size, not a colour', (utility) => {
    expect(cn(utility, 'text-sm')).toBe('text-sm')
    expect(cn('text-sm', utility)).toBe(utility)
    expect(cn(utility, 'text-primary')).toBe(`${utility} text-primary`)
  })
})

describe('cn and the type roles (type-*)', () => {
  it('lets the last role win and keeps a text colour', () => {
    expect(cn('type-button', 'type-label')).toBe('type-label')
    expect(cn('type-label text-muted-foreground', 'type-button')).toBe('text-muted-foreground type-button')
    expect(cn('type-body', 'text-link')).toBe('type-body text-link')
  })

  it('drops a bare size, weight, line height or tracking written before a role', () => {
    expect(cn('text-sm font-medium leading-tight tracking-wide', 'type-heading')).toBe('type-heading')
  })

  it('keeps a text-scaled-* card size next to a role (two different jobs)', () => {
    expect(cn('type-body', 'text-scaled-base')).toBe('type-body text-scaled-base')
  })
})

describe('cn knows every type-* role of index.css', () => {
  const index = readFileSync(fileURLToPath(new URL('../../index.css', import.meta.url)), 'utf8')
  const roles = [...index.matchAll(/^@utility (type-[a-z-]+) \{/gm)].map((match) => match[1]!)

  it('finds them (guards against a silently empty parse)', () => {
    expect(roles.length).toBeGreaterThanOrEqual(10)
  })

  it.each(roles)('"%s" is a type role', (role) => {
    expect(cn('type-label', role)).toBe(role)
    expect(cn(role, 'text-primary')).toBe(`${role} text-primary`)
  })
})
