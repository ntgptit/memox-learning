import { describe, expect, it } from 'vitest'
import { adminPageVariants } from './page-variants'

function classSet(value: string): string[] {
  return value.split(/\s+/).filter(Boolean).sort()
}

const FRAME = ['mx-auto', 'flex', 'w-full', 'min-w-0', 'flex-col']
const COLUMN = [...FRAME, 'max-w-312', 'px-4', 'md:px-6', 'pb-12', 'md:pb-16']
const COMPACT_COLUMN = [...FRAME, 'max-w-312', 'px-4', 'md:px-6', 'gap-4', 'pt-3', 'pb-8', 'md:pt-5', 'md:pb-10']

function rootOf(...extra: string[]): string[] {
  return [...COLUMN, ...extra].sort()
}

function maxWidths(value: string): string[] {
  return classSet(value).filter((name) => /^max-w-/.test(name))
}

describe('adminPageVariants', () => {
  it('defaults to the index root in the 1200 px column of the top bar and the shared exam screens', () => {
    expect(classSet(adminPageVariants())).toEqual(rootOf('gap-6', 'pt-5', 'md:pt-9'))
  })

  it('keeps the shorter top padding of a detail page', () => {
    expect(classSet(adminPageVariants({ kind: 'detail' }))).toEqual(rootOf('gap-6', 'pt-4', 'md:pt-7'))
  })

  it('spaces blocks wider for relaxed and spacious pages', () => {
    expect(classSet(adminPageVariants({ spacing: 'relaxed' }))).toEqual(rootOf('gap-8', 'pt-5', 'md:pt-9'))
    expect(classSet(adminPageVariants({ spacing: 'spacious' }))).toEqual(rootOf('gap-10', 'pt-5', 'md:pt-9'))
  })

  it('caps the blocks of a form page at 720 px inside the same column, so its heading starts where every other page starts', () => {
    expect(classSet(adminPageVariants({ measure: 'form', kind: 'detail' }))).toEqual(rootOf('gap-6', 'pt-4', 'md:pt-7', '*:max-w-180'))
  })

  it('keeps the 1200 px column for the standard, full and form measures', () => {
    for (const measure of ['standard', 'full', 'form'] as const) {
      expect(maxWidths(adminPageVariants({ measure }))).toEqual(['max-w-312'])
    }
    expect(classSet(adminPageVariants({ measure: 'standard' }))).toEqual(classSet(adminPageVariants()))
  })

  it('widens the column to 1440 px for a wide page and nothing else', () => {
    expect(classSet(adminPageVariants({ measure: 'wide' }))).toEqual([...FRAME, 'max-w-360', 'px-4', 'md:px-6', 'pb-12', 'md:pb-16', 'gap-6', 'pt-5', 'md:pt-9'].sort())
  })

  it('lets a workbench fill the frame edge to edge, without the column padding', () => {
    expect(classSet(adminPageVariants({ measure: 'workbench' }))).toEqual(
      [...FRAME, 'max-w-none', 'flex-1', 'min-h-0', 'px-0', 'md:px-0', 'pb-0', 'md:pb-0', 'gap-6', 'pt-0', 'md:pt-0'].sort(),
    )
  })

  it('tightens gaps and padding for a compact page, replacing the standard ones', () => {
    expect(classSet(adminPageVariants({ density: 'compact' }))).toEqual([...COMPACT_COLUMN].sort())
    expect(classSet(adminPageVariants({ measure: 'wide', density: 'compact' }))).toEqual(
      [...COMPACT_COLUMN.filter((name) => name !== 'max-w-312'), 'max-w-360'].sort(),
    )
  })

  it('drops every gap and padding of a compact workbench', () => {
    expect(classSet(adminPageVariants({ measure: 'workbench', density: 'compact' }))).toEqual(
      [...FRAME, 'max-w-none', 'flex-1', 'min-h-0', 'px-0', 'md:px-0', 'gap-0', 'pt-0', 'pb-0', 'md:pt-0', 'md:pb-0'].sort(),
    )
  })

  it('never leaves two utilities of one property on the root', () => {
    for (const measure of ['standard', 'full', 'wide', 'form', 'workbench'] as const) {
      for (const density of ['standard', 'compact'] as const) {
        const classes = classSet(adminPageVariants({ measure, density }))
        for (const prefix of ['gap-', 'pt-', 'pb-', 'px-', 'md:pt-', 'md:pb-', 'md:px-', 'max-w-']) {
          expect(classes.filter((name) => name.startsWith(prefix)).length).toBeLessThanOrEqual(1)
        }
      }
    }
  })
})
