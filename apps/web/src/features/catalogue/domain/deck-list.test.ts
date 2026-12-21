import { describe, expect, it } from 'vitest'

import { deckListRows, decksOfPair, languagePairLabel, type DeckListDeck } from './deck-list'

const deck = (id: string, firstName: string, parentId: string | null = null, isHidden = false): DeckListDeck => ({
  id,
  parentId,
  firstName,
  secondName: '',
  isHidden,
})

const names = (rows: { deck: DeckListDeck; depth: number }[]) => rows.map((row) => `${'-'.repeat(row.depth)}${row.deck.firstName}`)

describe('deckListRows', () => {
  const decks = [deck('b', 'Verbs'), deck('a', 'animals'), deck('c', 'Irregular', 'b'), deck('d', 'Phrasal', 'b'), deck('e', 'Deep', 'c')]

  it('lists roots by name (case-insensitive) with children collapsed', () => {
    const rows = deckListRows(decks, new Set(), 'vi')
    expect(names(rows)).toEqual(['animals', 'Verbs'])
    expect(rows[1]).toMatchObject({ hasChildren: true, expanded: false })
  })

  it('shows the children of expanded decks only', () => {
    expect(names(deckListRows(decks, new Set(['b']), 'vi'))).toEqual(['animals', 'Verbs', '-Irregular', '-Phrasal'])
    expect(names(deckListRows(decks, new Set(['b', 'c']), 'vi'))).toEqual(['animals', 'Verbs', '-Irregular', '--Deep', '-Phrasal'])
    expect(names(deckListRows(decks, new Set(['c']), 'vi'))).toEqual(['animals', 'Verbs'])
  })

  it('treats a deck with a missing parent as a root, and keeps its own sub-decks under it', () => {
    const rows = deckListRows([deck('x', 'Orphan', 'gone'), deck('k', 'Kid', 'x')], new Set(['x']), 'vi')
    expect(names(rows)).toEqual(['Orphan', '-Kid'])
  })

  it('leaves a hidden deck out with its sub-decks, which are not orphans', () => {
    const rows = deckListRows([deck('x', 'Orphan', 'gone'), deck('h', 'Hidden', null, true), deck('k', 'Kid', 'h')], new Set(['h']), 'vi')
    expect(names(rows)).toEqual(['Orphan'])
  })

  it('lists hidden decks too when asked', () => {
    const rows = deckListRows([deck('h', 'Hidden', null, true), deck('k', 'Kid', 'h'), deck('o', 'Open')], new Set(['h']), 'vi', { showHidden: true })
    expect(names(rows)).toEqual(['Hidden', '-Kid', 'Open'])
  })

  it('sorts by the second name when the first is blank', () => {
    const rows = deckListRows([{ id: 'z', parentId: null, firstName: ' ', secondName: 'Zeta', isHidden: false }, deck('m', 'Mu')], new Set(), 'vi')
    expect(rows.map((row) => row.deck.id)).toEqual(['m', 'z'])
  })

  it('shows the decks of a corrupt parent cycle once, one of them as a root', () => {
    const rows = deckListRows([deck('p', 'P', 'q'), deck('q', 'Q', 'p')], new Set(['p', 'q']), 'vi')
    expect(rows.map((row) => [row.deck.id, row.depth])).toEqual([
      ['p', 0],
      ['q', 1],
    ])
  })
})

const tree = (hidden: readonly string[] = []) =>
  [
    ['a', null],
    ['b', 'a'],
    ['c', 'b'],
    ['d', 'c'],
    ['e', 'd'],
    ['f', 'b'],
    ['g', 'f'],
    ['h', 'a'],
    ['x', null],
  ].map(([id, parent]) => deck(id as string, (id as string).toUpperCase(), parent, hidden.includes(id as string)))
const everyDeck = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'x'])

describe('deckListRows on a multi-level tree with hidden branches', () => {
  it('lists every level when nothing is hidden', () => {
    expect(names(deckListRows(tree(), everyDeck, 'vi'))).toEqual(['A', '-B', '--C', '---D', '----E', '--F', '---G', '-H', 'X'])
  })

  it('hiding a mid-level deck hides its whole branch, not just the deck', () => {
    const rows = deckListRows(tree(['f']), everyDeck, 'vi')
    expect(names(rows)).toEqual(['A', '-B', '--C', '---D', '----E', '-H', 'X'])
  })

  it('hiding the root takes every deck of its branch out, whatever the depth', () => {
    expect(names(deckListRows(tree(['a']), everyDeck, 'vi'))).toEqual(['X'])
  })

  it('a deck hidden inside an already hidden branch changes nothing', () => {
    expect(names(deckListRows(tree(['b', 'f']), everyDeck, 'vi'))).toEqual(['A', '-H', 'X'])
  })

  it('does not count hidden children as children of their parent', () => {
    const rows = deckListRows([deck('a', 'A'), deck('b', 'B', 'a', true)], new Set(), 'vi')
    expect(rows).toMatchObject([{ deck: { id: 'a' }, hasChildren: false }])
  })

  it('shows the hidden decks again, in place and with their sub-decks, with showHidden', () => {
    expect(names(deckListRows(tree(['a']), everyDeck, 'vi', { showHidden: true }))).toEqual(['A', '-B', '--C', '---D', '----E', '--F', '---G', '-H', 'X'])
    expect(names(deckListRows(tree(['f']), everyDeck, 'vi', { showHidden: true }))).toEqual(['A', '-B', '--C', '---D', '----E', '--F', '---G', '-H', 'X'])
  })

  it('keeps a hidden cycle out of the list', () => {
    const cycle = [deck('p', 'P', 'q', true), deck('q', 'Q', 'p'), deck('o', 'Open')]
    expect(names(deckListRows(cycle, new Set(['p', 'q']), 'vi'))).toEqual(['Open'])
  })
})

describe('languagePairLabel', () => {
  it('shows codes in upper case and ? for an unknown language', () => {
    const codes = new Map([
      [1, 'en'],
      [2, 'vi'],
    ])
    expect(languagePairLabel(codes, 1, 2)).toBe('EN → VI')
    expect(languagePairLabel(codes, 1, 9)).toBe('EN → ?')
  })
})

describe('decksOfPair', () => {
  const deck = (id: string, parentId: string | null, firstLanguageId: number, secondLanguageId: number) => ({
    id,
    parentId,
    firstName: id,
    secondName: '',
    isHidden: false,
    firstLanguageId,
    secondLanguageId,
  })
  const decks = [deck('en-vi', null, 1, 2), deck('en-vi-child', 'en-vi', 1, 2), deck('vi-en', null, 2, 1), deck('odd-child', 'vi-en', 1, 3), deck('orphan', 'gone', 1, 2)]

  it('keeps every deck without a pair', () => {
    expect(decksOfPair(decks, null)).toHaveLength(5)
  })

  it('keeps the roots stored with exactly that pair and everything below them, whatever the sub-deck languages', () => {
    expect(decksOfPair(decks, { firstLanguageId: 2, secondLanguageId: 1 }).map((entry) => entry.id)).toEqual(['vi-en', 'odd-child'])
  })

  it('treats a deck whose parent is missing as a root', () => {
    expect(decksOfPair(decks, { firstLanguageId: 1, secondLanguageId: 2 }).map((entry) => entry.id)).toEqual(['en-vi', 'en-vi-child', 'orphan'])
  })
})

describe('deck list sort (UC-CAT-10)', () => {
  const dated = (id: string, firstName: string, createdAt: string, updatedAt: string, parentId: string | null = null): DeckListDeck => ({ ...deck(id, firstName, parentId), createdAt, updatedAt })
  const decks = [
    dated('a', 'Alpha', '2026-01-02T00:00:00Z', '2026-03-01T00:00:00Z'),
    dated('b', 'Beta', '2026-01-03T00:00:00Z', '2026-02-01T00:00:00Z'),
    dated('c', 'Gamma', '2026-01-01T00:00:00Z', '2026-04-01T00:00:00Z'),
    dated('d', 'Delta', '2026-01-09T00:00:00Z', '2026-01-01T00:00:00Z', 'a'),
    dated('e', 'Eps', '2026-01-08T00:00:00Z', '2026-01-02T00:00:00Z', 'a'),
  ]
  const order = (sort: { key: 'name' | 'created' | 'updated'; direction: 'asc' | 'desc' }) => names(deckListRows(decks, new Set(['a']), 'vi', { sort }))

  it('orders by name either way', () => {
    expect(order({ key: 'name', direction: 'asc' })).toEqual(['Alpha', '-Delta', '-Eps', 'Beta', 'Gamma'])
    expect(order({ key: 'name', direction: 'desc' })).toEqual(['Gamma', 'Beta', 'Alpha', '-Eps', '-Delta'])
  })

  it('orders siblings by creation or update date, keeping children under their parent', () => {
    expect(order({ key: 'created', direction: 'asc' })).toEqual(['Gamma', 'Alpha', '-Eps', '-Delta', 'Beta'])
    expect(order({ key: 'created', direction: 'desc' })).toEqual(['Beta', 'Alpha', '-Delta', '-Eps', 'Gamma'])
    expect(order({ key: 'updated', direction: 'desc' })).toEqual(['Gamma', 'Alpha', '-Eps', '-Delta', 'Beta'])
  })

  it('breaks date ties by name and puts a deck without dates first when ascending', () => {
    const tied = [dated('x', 'Zed', '2026-01-01T00:00:00Z', ''), dated('y', 'Abe', '2026-01-01T00:00:00Z', ''), deck('z', 'Undated')]
    expect(names(deckListRows(tied, new Set(), 'vi', { sort: { key: 'created', direction: 'asc' } }))).toEqual(['Undated', 'Abe', 'Zed'])
  })
})
