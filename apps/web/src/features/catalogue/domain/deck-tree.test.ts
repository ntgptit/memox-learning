import { describe, expect, it } from 'vitest'

import { visibleBranchIds } from './deck-tree'

const deck = (id: string, parentId: string | null, isHidden = false) => ({ id, parentId, isHidden })

describe('visibleBranchIds', () => {
  const tree = [deck('root', null), deck('a', 'root'), deck('a1', 'a'), deck('b', 'root', true), deck('b1', 'b'), deck('other', null)]

  it('is the deck and every visible deck below it, at every level', () => {
    expect([...visibleBranchIds('root', tree)].sort()).toEqual(['a', 'a1', 'root'])
    expect(visibleBranchIds('a1', tree)).toEqual(['a1'])
  })

  it('leaves a hidden sub-deck out with its whole branch, but keeps the deck asked for even when it is hidden', () => {
    expect([...visibleBranchIds('b', tree)].sort()).toEqual(['b', 'b1'])
    expect(visibleBranchIds('root', tree)).not.toContain('b1')
  })

  it('does not reach decks apart from the branch', () => {
    expect(visibleBranchIds('root', tree)).not.toContain('other')
  })

  it('is safe against a corrupt parent cycle', () => {
    const cyclic = [deck('x', 'y'), deck('y', 'x')]
    expect([...visibleBranchIds('x', cyclic)].sort()).toEqual(['x', 'y'])
  })

  it('is just the deck when the list does not hold it', () => {
    expect(visibleBranchIds('gone', tree)).toEqual(['gone'])
  })
})
