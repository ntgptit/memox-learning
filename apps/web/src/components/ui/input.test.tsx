import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Input } from './input'
import { InputGroup, InputGroupInput } from './input-group'
import { Select, SelectTrigger, SelectValue } from './select'
import { Textarea } from './textarea'

const FIELDS: readonly (readonly [string, () => React.ReactElement, string])[] = [
  ['Input', () => <Input aria-label="e-mail" />, 'input'],
  ['Input compact', () => <Input aria-label="search" size="compact" />, 'input'],
  ['InputGroup', () => <InputGroup><InputGroupInput aria-label="password" /></InputGroup>, 'input-group'],
  ['Textarea', () => <Textarea aria-label="note" />, 'textarea'],
  ['SelectTrigger', () => <Select><SelectTrigger aria-label="level"><SelectValue /></SelectTrigger></Select>, 'select-trigger'],
]

function classesOf(markup: string, slot: string): string[] {
  const tag = new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`).exec(markup)?.[0] ?? ''
  return (/class="([^"]*)"/.exec(tag)?.[1] ?? '').split(' ')
}

describe('the edge of a field at rest', () => {
  it.each(FIELDS)('%s has the 1 px --field-edge, not a transparent edge', (_name, field, slot) => {
    const classes = classesOf(renderToStaticMarkup(field()), slot)
    expect(classes).toEqual(expect.arrayContaining(['border', 'border-field-edge', 'bg-secondary']))
    expect(classes).not.toContain('border-transparent')
  })

  it('leaves the input inside a group without its own edge, so the group draws the only one', () => {
    const markup = renderToStaticMarkup(<InputGroup><InputGroupInput aria-label="password" /></InputGroup>)
    expect(classesOf(markup, 'input-group-control')).toContain('border-0')
  })
})

describe('the focus of an input group (defect 2026-12-10-dev-input-group-focus-preview-looks-at-rest)', () => {
  it('keeps the control see-through on focus, so it does not paint over the group\'s focus edge it overlaps (-my-px)', () => {
    const classes = classesOf(renderToStaticMarkup(<InputGroup><InputGroupInput aria-label="search" /></InputGroup>), 'input-group-control')
    expect(classes).toContain('-my-px')
    expect(classes).toContain('focus-visible:bg-transparent')
    expect(classes).not.toContain('focus-visible:bg-card')
  })

  it('draws the group\'s focus look for a control pinned with data-preview="focus" too (the /dev focus column, SC44)', () => {
    const classes = classesOf(renderToStaticMarkup(<InputGroup><InputGroupInput aria-label="search" /></InputGroup>), 'input-group')
    expect(classes.some((name) => name.includes('[data-preview~=focus]') && name.endsWith(':border-ring'))).toBe(true)
  })
})

describe('a browser-filled field (defect 2026-12-12-login-autofill-two-tone-password-field)', () => {
  it('clips what the control paints to the inside of the group\'s edge, so the autofill fill cannot cover the edge it overlaps (-my-px)', () => {
    const classes = classesOf(renderToStaticMarkup(<InputGroup><InputGroupInput aria-label="password" /></InputGroup>), 'input-group')
    expect(classes).toContain('overflow-hidden')
  })
})
