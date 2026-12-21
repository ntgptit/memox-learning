import { describe, expect, it } from 'vitest'

import { addableKinds, buildTree, findNode, listRoots, moveTargets, pathTo, subtreeIds, type TreeNodeData } from './curated-tree'

const node = (id: string, parentId: string | null, cardCount = 0): TreeNodeData => ({ id, parentId, firstName: id, secondName: '', cardCount })

const nodes = [node('root', null), node('family', 'root', 3), node('school', 'root'), node('tools', 'school', 2), node('activities', 'school', 1), node('other', null, 4)]

describe('buildTree', () => {
  it('sums the cards and counts the decks below, at every depth', () => {
    const tree = buildTree(nodes, 'root')
    expect(tree?.cardTotal).toBe(6)
    expect(tree?.subDeckTotal).toBe(4)
    expect(tree?.children.map((child) => child.deck.id)).toEqual(['family', 'school'])
    expect(tree?.children[1]?.cardTotal).toBe(3)
  })

  it('is null for an unknown root and survives a malformed cycle', () => {
    expect(buildTree(nodes, 'nope')).toBeNull()
    const cyclic = [node('a', 'b'), node('b', 'a')]
    expect(buildTree(cyclic, 'a')?.subDeckTotal).toBe(1)
  })
})

describe('findNode, pathTo, subtreeIds', () => {
  it('finds a node anywhere and gives the path from the root', () => {
    const tree = buildTree(nodes, 'root')!
    expect(findNode(tree, 'tools')?.deck.id).toBe('tools')
    expect(findNode(tree, 'other')).toBeNull()
    expect(pathTo(nodes, 'tools').map((deck) => deck.id)).toEqual(['root', 'school', 'tools'])
    expect(pathTo(nodes, 'root').map((deck) => deck.id)).toEqual(['root'])
    expect(pathTo(nodes, 'nope')).toEqual([])
  })

  it('lists a deck and everything under it', () => {
    expect([...subtreeIds(nodes, 'school')].sort()).toEqual(['activities', 'school', 'tools'])
  })
})

describe('what may be added', () => {
  it('lets a deck take cards or sub-decks, never both', () => {
    const tree = buildTree(nodes, 'root')!
    expect(addableKinds(tree)).toEqual({ card: false, subDeck: true })
    expect(addableKinds(findNode(tree, 'tools')!)).toEqual({ card: true, subDeck: false })
    expect(addableKinds({ deck: node('new', null), children: [], cardTotal: 0, subDeckTotal: 0 })).toEqual({ card: true, subDeck: true })
  })
})

describe('moveTargets', () => {
  it('leaves out the deck itself, its branch and the decks that hold cards', () => {
    expect(moveTargets(nodes, 'school').map((deck) => deck.id)).toEqual(['root'])
    expect(moveTargets(nodes, 'tools').map((deck) => deck.id)).toEqual(['root', 'school'])
  })
})

describe('listRoots', () => {
  it('lists the top decks with the size of their trees; a deck whose parent is missing counts as a root', () => {
    const rows = listRoots([...nodes, node('orphan', 'gone', 5)])
    expect(rows.map((row) => [row.deck.id, row.subDecks, row.cards])).toEqual([['root', 4, 6], ['other', 0, 4], ['orphan', 0, 5]])
  })
})
