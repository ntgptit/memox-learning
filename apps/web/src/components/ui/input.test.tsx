import { cleanup, render } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it } from 'vitest'

import { AvatarGroupCount } from './avatar'
import { Badge } from './badge'
import { Button } from './button'
import { Combobox, ComboboxChip, ComboboxChips, ComboboxContent } from './combobox'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
} from './dropdown-menu'
import { Input } from './input'
import { InputGroup, InputGroupButton, InputGroupInput, InputGroupText } from './input-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select'
import { Tabs, TabsList, TabsTrigger } from './tabs'
import { Textarea } from './textarea'
import { Toggle } from './toggle'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'
import { Tooltip, TooltipContent, TooltipProvider } from './tooltip'

const FIELDS: readonly (readonly [string, () => React.ReactElement, string])[] = [
  ['Input', () => <Input aria-label="e-mail" />, 'input'],
  ['Input compact', () => <Input aria-label="search" size="compact" />, 'input'],
  ['Input inline', () => <Input aria-label="cloze" size="inline" />, 'input'],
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

  it.each(FIELDS)('keeps %s free of sunken inset-shadow-field weight at rest on Bento cards', (_name, field, slot) => {
    const classes = classesOf(renderToStaticMarkup(field()), slot)
    expect(classes).not.toContain('inset-shadow-field')
  })

  it.each(FIELDS)('keeps %s free of competing Tailwind focus-visible:ring utilities so index.css draws a single crisp edge + soft halo', (_name, field, slot) => {
    const classes = classesOf(renderToStaticMarkup(field()), slot)
    expect(classes.some((name) => name.includes(':ring-4') || name.includes(':ring-3'))).toBe(false)
  })

  it('keeps Button, TabsTrigger, Toggle and Badge free of focus-visible:border-ring so outer focus outline never creates a double border', () => {
    const buttonClasses = classesOf(renderToStaticMarkup(<Button variant="outline">Huỷ</Button>), 'button')
    const tabClasses = classesOf(
      renderToStaticMarkup(
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Đến hạn</TabsTrigger>
          </TabsList>
        </Tabs>,
      ),
      'tabs-trigger',
    )
    const toggleClasses = classesOf(renderToStaticMarkup(<Toggle>Hàn</Toggle>), 'toggle')
    const badgeClasses = classesOf(renderToStaticMarkup(<Badge variant="vocab">Từ vựng</Badge>), 'badge')
    for (const classes of [buttonClasses, tabClasses, toggleClasses, badgeClasses]) {
      expect(classes).not.toContain('focus-visible:border-ring')
      expect(classes.some((name) => name.startsWith('focus-visible:ring-'))).toBe(false)
    }
  })

  it('uses scale B type-* roles and 4 px grid heights across auxiliary controls', () => {
    const buttonClasses = classesOf(renderToStaticMarkup(<InputGroupButton>Xoá</InputGroupButton>), 'button')
    expect(buttonClasses).toContain('type-label')
    expect(buttonClasses).not.toContain('text-sm')

    const textMarkup = renderToStaticMarkup(<InputGroupText>KRW</InputGroupText>)
    expect(textMarkup).toContain('type-meta')
    expect(textMarkup).not.toContain('text-sm')

    const countClasses = classesOf(renderToStaticMarkup(<AvatarGroupCount>+3</AvatarGroupCount>), 'avatar-group-count')
    expect(countClasses).toContain('type-label')
    expect(countClasses).not.toContain('text-sm')

    const chipsMarkup = renderToStaticMarkup(
      <Combobox multiple defaultValue={['ko']}>
        <ComboboxChips>
          <ComboboxChip>KO</ComboboxChip>
        </ComboboxChips>
      </Combobox>,
    )
    expect(classesOf(chipsMarkup, 'combobox-chips')).toContain('type-body')
    expect(classesOf(chipsMarkup, 'combobox-chips')).not.toContain('text-sm')
    expect(classesOf(chipsMarkup, 'combobox-chip')).toEqual(expect.arrayContaining(['h-6', 'type-label']))
    expect(classesOf(chipsMarkup, 'combobox-chip')).not.toContain('text-xs')

    const tooltipMarkup = renderToStaticMarkup(
      <TooltipProvider>
        <Tooltip open>
          <TooltipContent>Nghe phát âm</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    )
    expect(tooltipMarkup).not.toContain('text-xs')
  })
})

describe('touch floor and mobile ergonomics (Phase 2.2)', () => {
  afterEach(() => cleanup())

  it('keeps default fields at h-11 and upgrades compact/sm fields to h-11 on coarse pointers', () => {
    expect(classesOf(renderToStaticMarkup(<Input aria-label="email" />), 'input')).toContain('h-11')
    expect(classesOf(renderToStaticMarkup(<Input aria-label="search" size="compact" />), 'input')).toEqual(
      expect.arrayContaining(['h-9', 'pointer-coarse:h-11']),
    )
    expect(classesOf(renderToStaticMarkup(<InputGroup size="compact"><InputGroupInput aria-label="search" /></InputGroup>), 'input-group')).toEqual(
      expect.arrayContaining(['data-[size=compact]:h-9', 'pointer-coarse:data-[size=compact]:h-11']),
    )
    expect(classesOf(renderToStaticMarkup(<InputGroupButton size="xs">Go</InputGroupButton>), 'button')).toEqual(
      expect.arrayContaining(['h-9', 'pointer-coarse:h-11', 'pointer-coarse:min-w-11']),
    )
    expect(classesOf(renderToStaticMarkup(<InputGroupButton size="icon-xs" aria-label="clear" />), 'button')).toEqual(
      expect.arrayContaining(['size-9', 'pointer-coarse:size-11']),
    )
    expect(classesOf(renderToStaticMarkup(<Select><SelectTrigger size="sm" aria-label="filter"><SelectValue /></SelectTrigger></Select>), 'select-trigger')).toEqual(
      expect.arrayContaining(['data-[size=sm]:h-9', 'pointer-coarse:data-[size=sm]:h-11']),
    )
    const select = renderToStaticMarkup(<Select><SelectTrigger aria-label="filter"><SelectValue /></SelectTrigger></Select>)
    expect(classesOf(select, 'select-trigger')).toContain('type-input')
    expect(select).toContain('pointer-events-none size-4')
    render(
      <Combobox open multiple defaultValue={['ko']}>
        <ComboboxChips>
          <ComboboxChip>KO</ComboboxChip>
        </ComboboxChips>
        <ComboboxContent>
          <div>x</div>
        </ComboboxContent>
      </Combobox>,
    )
    const chips = document.querySelector('[data-slot="combobox-chips"]')
    const content = document.querySelector('[data-slot="combobox-content"]')
    expect(chips?.className.split(' ')).toEqual(expect.arrayContaining(['min-h-9', 'pointer-coarse:min-h-11']))
    expect(content?.className.split(' ')).toContain('pointer-coarse:*:data-[slot=input-group]:h-11')
  })

  it('gives SelectItem and all DropdownMenu item variants pointer-coarse:min-h-11', () => {
    render(
      <Select open>
        <SelectTrigger aria-label="level"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="1">One</SelectItem>
        </SelectContent>
      </Select>,
    )
    expect(document.querySelector('[data-slot="select-item"]')?.className.split(' ')).toContain('pointer-coarse:min-h-11')
    cleanup()

    render(
      <DropdownMenu open>
        <DropdownMenuContent>
          <DropdownMenuItem>Action</DropdownMenuItem>
          <DropdownMenuCheckboxItem checked>Check</DropdownMenuCheckboxItem>
          <DropdownMenuRadioGroup value="a">
            <DropdownMenuRadioItem value="a">Radio</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>More</DropdownMenuSubTrigger>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>,
    )
    expect(document.querySelector('[data-slot="dropdown-menu-item"]')?.className.split(' ')).toContain('pointer-coarse:min-h-11')
    expect(document.querySelector('[data-slot="dropdown-menu-checkbox-item"]')?.className.split(' ')).toContain('pointer-coarse:min-h-11')
    expect(document.querySelector('[data-slot="dropdown-menu-radio-item"]')?.className.split(' ')).toContain('pointer-coarse:min-h-11')
    expect(document.querySelector('[data-slot="dropdown-menu-sub-trigger"]')?.className.split(' ')).toContain('pointer-coarse:min-h-11')
  })

  it('keeps ToggleGroup gap at least 8 px on touch when spaced up to 2, without touching spacing={0} or larger spacing', () => {
    const joined = classesOf(renderToStaticMarkup(<ToggleGroup spacing={0}><ToggleGroupItem value="a">A</ToggleGroupItem></ToggleGroup>), 'toggle-group')
    expect(joined).not.toContain('pointer-coarse:gap-2')

    const tight = classesOf(renderToStaticMarkup(<ToggleGroup spacing={1}><ToggleGroupItem value="a">A</ToggleGroupItem></ToggleGroup>), 'toggle-group')
    expect(tight).toContain('pointer-coarse:gap-2')

    const defaultGroup = classesOf(renderToStaticMarkup(<ToggleGroup><ToggleGroupItem value="a">A</ToggleGroupItem></ToggleGroup>), 'toggle-group')
    expect(defaultGroup).toContain('pointer-coarse:gap-2')

    const wide = classesOf(renderToStaticMarkup(<ToggleGroup spacing={3}><ToggleGroupItem value="a">A</ToggleGroupItem></ToggleGroup>), 'toggle-group')
    expect(wide).not.toContain('pointer-coarse:gap-2')
  })

  it('keeps Textarea compact on mobile keyboards while preserving md:min-h-22 on desktop', () => {
    expect(classesOf(renderToStaticMarkup(<Textarea aria-label="note" />), 'textarea')).toEqual(
      expect.arrayContaining(['min-h-20', 'md:min-h-22']),
    )
  })

  it('provides size="inline" h-8 cloze inputs and symmetric items-stretch segmented TabsList', () => {
    expect(classesOf(renderToStaticMarkup(<Input aria-label="cloze" size="inline" />), 'input')).toEqual(
      expect.arrayContaining(['h-8', 'rounded-lg', 'px-2.5', 'py-0']),
    )
    expect(classesOf(renderToStaticMarkup(<Input aria-label="cloze" size="inline" />), 'input')).not.toContain('pointer-coarse:h-11')
    const tabsMarkup = renderToStaticMarkup(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">Nghe chép chính tả</TabsTrigger>
          <TabsTrigger value="b">Luyện nhại</TabsTrigger>
        </TabsList>
      </Tabs>,
    )
    expect(classesOf(tabsMarkup, 'tabs-list')).toEqual(expect.arrayContaining(['items-stretch', 'p-1']))
    expect(classesOf(tabsMarkup, 'tabs-trigger')).toContain('h-full')
    expect(classesOf(tabsMarkup, 'tabs-trigger')).not.toContain('py-1')
  })
})
