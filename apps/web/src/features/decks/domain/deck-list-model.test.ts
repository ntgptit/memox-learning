import { describe, expect, it } from 'vitest'

import { deckLearnedPercent, type DeckWithSummary } from '@/features/catalogue'
import { DEFAULT_DECK_SORT } from '@/features/preferences'

import { buildDeckListModel, filterSubDecks, findDeck, groupDecksByStep, pairNextStep, type DeckListSource, type DeckListView } from './deck-list-model'

function deck(id: string, partial: Partial<DeckWithSummary> & { due?: number; fresh?: number; learned?: number } = {}): DeckWithSummary {
  const { due = 0, fresh = 0, learned = 0, ...rest } = partial
  const cards = due + fresh + learned
  return {
    id,
    firstName: id,
    secondName: '',
    firstLanguageId: 1,
    secondLanguageId: 2,
    parentId: null,
    author: null,
    place: null,
    note: null,
    link: null,
    illustrationKey: null,
    isHidden: false,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    coverText: null,
    summary: {
      cardCount: cards,
      newCount: fresh,
      dueCount: due,
      learnedCount: learned,
      progressPercent: 0,
      subDeckCount: 0,
      learningCount: due,
      playableCount: cards,
      earlyLearningCount: due,
      lateLearningCount: 0,
      coverCardId: null,
    },
    ...rest,
  }
}

const VIEW: DeckListView = { locale: 'vi', sort: DEFAULT_DECK_SORT, showHidden: false, pair: null, filter: 'all' }

function source(decks: DeckWithSummary[], extra: Partial<DeckListSource> = {}): DeckListSource {
  return {
    decks,
    codes: new Map([
      [1, 'en'],
      [2, 'vi'],
      [5, 'ko'],
    ]),
    pairs: [
      { firstLanguageId: 1, secondLanguageId: 2 },
      { firstLanguageId: 5, secondLanguageId: 2 },
    ],
    deckIdsWithCards: new Set(decks.filter((row) => row.summary.cardCount > 0).map((row) => row.id)),
    openSessionIds: new Set(),
    rootSessionPair: null,
    ...extra,
  }
}

describe('buildDeckListModel', () => {
  const decks = [
    deck('Bravo', { due: 3, fresh: 2 }),
    deck('Alpha', { fresh: 5 }),
    deck('Child', { parentId: 'Alpha', fresh: 5 }),
    deck('Korean', { firstLanguageId: 5, due: 4 }),
    deck('Hidden', { isHidden: true, due: 9 }),
    deck('Learned', { learned: 4 }),
  ]

  it('nests sub-decks under their root, sorted, and leaves hidden branches out', () => {
    const model = buildDeckListModel(source(decks), VIEW)
    expect(model.roots.map((node) => node.id)).toEqual(['Alpha', 'Bravo', 'Korean', 'Learned'])
    expect(findDeck(model.roots, 'Child')?.pairLabel).toBe('EN → VI')
    expect(findDeck(model.roots, 'Korean')?.termLang).toBe('ko')
    expect(findDeck(model.roots, 'Child')?.termLang).toBe('en')
    expect(model.roots[0]!.children.map((node) => node.id)).toEqual(['Child'])
    expect(model.hiddenCount).toBe(1)
  })

  it('brings hidden decks back when asked', () => {
    const model = buildDeckListModel(source(decks), { ...VIEW, showHidden: true })
    expect(findDeck(model.roots, 'Hidden')?.hidden).toBe(true)
  })

  it('derives each deck study action with the existing rule: session, then due, then new', () => {
    const model = buildDeckListModel(source(decks, { openSessionIds: new Set(['Bravo']) }), VIEW)
    expect(findDeck(model.roots, 'Bravo')?.action).toBe('resume')
    expect(findDeck(model.roots, 'Alpha')?.action).toBe('learn')
    expect(findDeck(model.roots, 'Korean')?.action).toBe('review')
    expect(findDeck(model.roots, 'Learned')?.action).toBeNull()
    expect(findDeck(model.roots, 'Learned')?.learned).toBe(true)
  })

  it('counts the state filters on root decks and filters by them', () => {
    const model = buildDeckListModel(source(decks), { ...VIEW, filter: 'due' })
    expect(model.filterCounts).toEqual({ all: 4, due: 2, new: 2, learned: 1 })
    expect(model.roots.map((node) => node.id)).toEqual(['Bravo', 'Korean'])
    expect(model.rootCount).toBe(4)
  })

  it('names the lead deck of each pair for the stage card: most cards due, then most new, then most cards, never an empty or hidden deck', () => {
    const lead = (decks: DeckWithSummary[]) => buildDeckListModel(source(decks), VIEW).plans.map((plan) => plan.leadDeck)
    expect(lead([deck('a', { due: 2 }), deck('b', { due: 6 }), deck('k', { firstLanguageId: 5, fresh: 3 }), deck('m', { firstLanguageId: 5, fresh: 9 })])).toEqual([
      { id: 'b', name: 'b', termLang: 'en' },
      { id: 'm', name: 'm', termLang: 'ko' },
    ])
    expect(lead([deck('a', { learned: 2 }), deck('b', { learned: 5 }), deck('c', { due: 9, isHidden: true })])).toEqual([{ id: 'b', name: 'b', termLang: 'en' }])
    expect(lead([deck('a')])).toEqual([null])
  })

  it('plans one study step per ordered pair from its visible roots, never mixing pairs', () => {
    const model = buildDeckListModel(source(decks, { rootSessionPair: { firstLanguageId: 1, secondLanguageId: 2 } }), VIEW)
    expect(model.plans).toEqual([
      expect.objectContaining({ key: '1-2', label: 'EN → VI', dueCount: 3, newCount: 7, hasOpenRootSession: true }),
      expect.objectContaining({ key: '5-2', label: 'KO → VI', dueCount: 4, newCount: 0, hasOpenRootSession: false }),
    ])
    expect(model.plans.map(pairNextStep)).toEqual(['review', 'review'])
  })

  it('marks every pair with an open root session from rootSessionPairs', () => {
    const model = buildDeckListModel(
      source(decks, {
        rootSessionPair: null,
        rootSessionPairs: [
          { firstLanguageId: 1, secondLanguageId: 2 },
          { firstLanguageId: 5, secondLanguageId: 2 },
        ],
      }),
      VIEW,
    )
    expect(model.plans.map((plan) => [plan.key, plan.hasOpenRootSession])).toEqual([
      ['1-2', true],
      ['5-2', true],
    ])
  })

  it('adds the four stages over a pair\'s visible roots, for the progress ring of "Today"', () => {
    const model = buildDeckListModel(source([deck('A', { due: 3, fresh: 2, learned: 5 }), deck('B', { fresh: 4 }), deck('Hidden', { isHidden: true, learned: 50 })]), VIEW)
    expect(model.plans[0]!.stages).toEqual({ learned: 5, late: 0, early: 3, fresh: 6 })
  })

  it('counts the visible root decks of each pair for the pair tabs', () => {
    const model = buildDeckListModel(source(decks), VIEW)
    expect(model.pairChoices).toEqual([
      { key: '1-2', label: 'EN → VI', count: 3 },
      { key: '5-2', label: 'KO → VI', count: 1 },
    ])
  })

  it('carries the details the wide list\'s panel shows', () => {
    const model = buildDeckListModel(source([deck('A', { author: 'Cambridge', note: 'Band 6.5' })]), VIEW)
    expect(model.roots[0]).toEqual(expect.objectContaining({ author: 'Cambridge', note: 'Band 6.5', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }))
  })

  it('lists only the decks of the chosen pair', () => {
    const model = buildDeckListModel(source(decks), { ...VIEW, pair: '5-2' })
    expect(model.roots.map((node) => node.id)).toEqual(['Korean'])
    expect(model.pairChoices.map((choice) => choice.label)).toEqual(['EN → VI', 'KO → VI'])
  })
})

describe('pairNextStep', () => {
  it('reviews first, then resumes, then learns new', () => {
    expect(pairNextStep({ dueCount: 1, newCount: 1, hasOpenRootSession: true })).toBe('review')
    expect(pairNextStep({ dueCount: 0, newCount: 1, hasOpenRootSession: true })).toBe('resume')
    expect(pairNextStep({ dueCount: 0, newCount: 1, hasOpenRootSession: false })).toBe('learn')
    expect(pairNextStep({ dueCount: 0, newCount: 0, hasOpenRootSession: false })).toBeNull()
  })
})

describe('learnedPercent of a deck node', () => {
  it('is deckLearnedPercent of the deck summary, whatever its BR-CAT-01 average says, and computes inProgressPercent from touched cards', () => {
    const decks = [deck('a', { learned: 1, fresh: 2, due: 1 }), deck('b', { learned: 3, fresh: 1 })]
    decks[0]!.summary.progressPercent = 90
    const roots = buildDeckListModel(source(decks), VIEW).roots
    for (const row of decks) expect(roots.find((node) => node.id === row.id)?.learnedPercent).toBe(deckLearnedPercent(row.summary))
    expect(roots.find((node) => node.id === 'a')?.learnedPercent).toBe(25)
    expect(roots.find((node) => node.id === 'a')?.inProgressPercent).toBe(50)
    expect(roots.find((node) => node.id === 'b')?.inProgressPercent).toBe(75)
  })
})

describe('groupDecksByStep', () => {
  it('splits the ordered decks by what waits (due, unfinished session, new, nothing) and keeps their order inside a group', () => {
    const model = buildDeckListModel(
      source([deck('Rest', { learned: 4 }), deck('Fresh', { fresh: 2 }), deck('Due2', { due: 2 }), deck('Open', { fresh: 1 }), deck('Due1', { due: 1 })], { openSessionIds: new Set(['Open']) }),
      VIEW,
    )
    const groups = groupDecksByStep(model.roots)
    expect(groups.map((group) => [group.key, group.decks.map((node) => node.id)])).toEqual([
      ['review', ['Due1', 'Due2']],
      ['resume', ['Open']],
      ['learn', ['Fresh']],
      ['rest', ['Rest']],
    ])
  })

  it('leaves empty groups out', () => {
    const model = buildDeckListModel(source([deck('Only', { fresh: 2 })]), VIEW)
    expect(groupDecksByStep(model.roots).map((group) => group.key)).toEqual(['learn'])
  })
})

describe('filterSubDecks', () => {
  const model = buildDeckListModel(
    {
      decks: [deck('p'), deck('a', { parentId: 'p', due: 2, fresh: 1 }), deck('b', { parentId: 'p', fresh: 3 }), deck('c', { parentId: 'p', learned: 4 })],
      codes: new Map([[1, 'ko'], [2, 'vi']]),
      pairs: [{ firstLanguageId: 1, secondLanguageId: 2 }],
      deckIdsWithCards: new Set(['a', 'b', 'c']),
      openSessionIds: new Set(),
      rootSessionPair: null,
    },
    { locale: 'vi', sort: DEFAULT_DECK_SORT, showHidden: true, pair: null, filter: 'all' },
  )
  const children = model.roots[0]!.children

  it('counts each state filter over the sub-decks and keeps the ones that match, in their order', () => {
    const due = filterSubDecks(children, 'due')
    expect(due.counts).toEqual({ all: 3, due: 1, new: 2, learned: 1 })
    expect(due.shown.map((child) => child.id)).toEqual(['a'])
    expect(filterSubDecks(children, 'new').shown.map((child) => child.id)).toEqual(children.filter((child) => child.newCount > 0).map((child) => child.id))
    expect(filterSubDecks(children, 'all').shown).toBe(children)
  })
})

describe('folder role and cardCount parity across hidden-only, mixed-legacy and excluded-card decks', () => {
  it('keeps hidden-only parents as folders, treats legacy mixed parents as decks, and preserves total cardCount with excluded cards', () => {
    const hiddenOnlyParent = deck('FolderHiddenOnly')
    const hiddenChild = deck('HiddenSub', { parentId: 'FolderHiddenOnly', isHidden: true, fresh: 3 })
    const mixedParent = deck('LegacyMixed', { fresh: 5 })
    const mixedChild = deck('MixedSub', { parentId: 'LegacyMixed', fresh: 2 })
    const excludedDeck = deck('FortyNinePlusOne', { fresh: 49 })
    excludedDeck.summary.cardCount = 50
    const model = buildDeckListModel(
      source([hiddenOnlyParent, hiddenChild, mixedParent, mixedChild, excludedDeck], {
        deckIdsWithCards: new Set(['HiddenSub', 'LegacyMixed', 'MixedSub', 'FortyNinePlusOne']),
      }),
      VIEW,
    )
    expect(findDeck(model.roots, 'FolderHiddenOnly')?.children).toEqual([])
    expect(findDeck(model.roots, 'FolderHiddenOnly')?.isFolder).toBe(true)
    expect(findDeck(model.roots, 'LegacyMixed')?.isFolder).toBe(false)
    const excludedNode = findDeck(model.roots, 'FortyNinePlusOne')!
    expect(excludedNode.cardCount).toBe(50)
    expect(excludedNode.stages.fresh).toBe(49)
  })
})
