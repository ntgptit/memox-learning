import { describe, expect, it } from 'vitest'

import { compareOrders, compareShotIndexes, shotKey } from './layout/shot-index.ts'

const key = (order: 'normal' | 'reversed', id: string, book = 'demo/vol-1') => shotKey({ book, scheme: 'light', order, width: 360, id })

describe('the index of the pictures of the layout harness', () => {
  it('names a picture by its book, scheme, order of the stylesheets, width and page', () => {
    expect(shotKey({ book: 'demo/vol-1', scheme: 'dark', order: 'reversed', width: 1440, id: 'p-2' })).toBe('demo/vol-1|dark|reversed|1440|p-2')
  })

  it('reports the pictures that changed, the ones that are gone and the ones that are new, each list sorted', () => {
    const before = { [key('normal', 'p-2')]: 'aa', [key('normal', 'p-1')]: 'bb', [key('normal', 'dom')]: 'cc', [key('normal', 'p-9')]: 'dd' }
    const after = { [key('normal', 'p-2')]: 'a2', [key('normal', 'p-1')]: 'b2', [key('normal', 'dom')]: 'cc', [key('normal', 'p-3')]: 'ee' }
    expect(compareShotIndexes(before, after)).toEqual({ changed: [key('normal', 'p-1'), key('normal', 'p-2')], missing: [key('normal', 'p-9')], added: [key('normal', 'p-3')] })
  })

  it('reports nothing for two runs that hold the same pictures', () => {
    const run = { [key('normal', 'p-1')]: 'aa', [key('reversed', 'p-1')]: 'zz' }
    expect(compareShotIndexes(run, { ...run })).toEqual({ changed: [], missing: [], added: [] })
  })

  it('keeps to the books and to the order of the stylesheets it is asked about', () => {
    const before = { [key('normal', 'p-1')]: 'aa', [key('reversed', 'p-1')]: 'bb', [key('normal', 'p-1', 'other/vol-1')]: 'cc' }
    const after = { [key('normal', 'p-1')]: 'aa', [key('reversed', 'p-1')]: 'b2', [key('normal', 'p-1', 'other/vol-1')]: 'c2' }
    expect(compareShotIndexes(before, after, { order: 'normal', books: ['demo/vol-1'] }).changed).toEqual([])
    expect(compareShotIndexes(before, after, { order: 'reversed' }).changed).toEqual([key('reversed', 'p-1')])
    expect(compareShotIndexes(before, after, { books: ['other/vol-1'] }).changed).toEqual([key('normal', 'p-1', 'other/vol-1')])
  })

  it('reports the pictures a book draws differently once the order of the stylesheets is reversed', () => {
    const index = {
      [key('normal', 'p-1')]: 'aa',
      [key('reversed', 'p-1')]: 'aa',
      [key('normal', 'p-2')]: 'bb',
      [key('reversed', 'p-2')]: 'b2',
      [key('normal', 'p-1', 'other/vol-1')]: 'cc',
      [key('reversed', 'p-1', 'other/vol-1')]: 'c2',
    }
    expect(compareOrders(index)).toEqual([key('normal', 'p-2'), key('normal', 'p-1', 'other/vol-1')].sort())
    expect(compareOrders(index, ['demo/vol-1'])).toEqual([key('normal', 'p-2')])
  })

  it('counts a picture that one of the two orders lacks as a difference, in whichever order it is missing', () => {
    expect(compareOrders({ [key('normal', 'p-1')]: 'aa' })).toEqual([key('normal', 'p-1')])
    expect(compareOrders({ [key('reversed', 'p-1')]: 'aa' })).toEqual([key('normal', 'p-1')])
  })
})
