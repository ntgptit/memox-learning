import { describe, expect, it } from 'vitest'

import { deckNameOfFile, planCuratedTree } from './curated-tree-import'

describe('planCuratedTree', () => {
  it('reads the top deck, its sub-decks by depth and the cards of each', () => {
    const plan = planCuratedTree(
      [
        ['#Topik', '#Topik VN'],
        ['*Bài 1', ''],
        ['사과', 'quả táo'],
        ['*Bài 2', ''],
        ['**Phần A', ''],
        ['물', 'nước'],
        ['', ''],
      ],
      'topik.xlsx',
    )
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.decks.map((deck) => [deck.firstName, deck.parent, deck.depth, deck.cards.length])).toEqual([
      ['Topik', null, 0, 0],
      ['Bài 1', 0, 1, 1],
      ['Bài 2', 0, 1, 0],
      ['Phần A', 2, 2, 1],
    ])
    expect(plan.decks[0]?.secondName).toBe('Topik VN')
    expect(plan.decks[1]?.cards[0]).toMatchObject({ firstText: '사과', secondText: 'quả táo' })
    expect(plan.cardTotal).toBe(2)
    expect(plan.skippedRows).toBe(1)
  })

  it('makes a file without a # row one deck named after the file', () => {
    const plan = planCuratedTree([['a', 'b'], ['c', 'd']], 'Từ vựng 1.csv')
    expect(plan).toMatchObject({ ok: true, cardTotal: 2 })
    if (plan.ok) expect(plan.decks).toHaveLength(1)
    if (plan.ok) expect(plan.decks[0]?.firstName).toBe('Từ vựng 1')
  })

  it('refuses a deck holding both cards and sub-decks, naming its row', () => {
    expect(planCuratedTree([['#Gốc', ''], ['a', 'b'], ['*Con', ''], ['c', 'd']], 'x.csv')).toEqual({ ok: false, error: 'mixed', row: 1 })
  })

  it('passes on the reader errors with their row', () => {
    expect(planCuratedTree([['#Gốc', ''], ['**Cháu', '']], 'x.csv')).toEqual({ ok: false, error: 'missingParent', row: 2 })
    expect(planCuratedTree([['a', 'b', 'c']], 'x.csv')).toEqual({ ok: false, error: 'extraColumns', row: 1 })
  })
})

describe('deckNameOfFile', () => {
  it('drops the extension', () => {
    expect(deckNameOfFile('Bộ thẻ.xlsx')).toBe('Bộ thẻ')
  })
})
