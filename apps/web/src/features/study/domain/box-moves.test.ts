import { describe, expect, it } from 'vitest'

import { ladderColumns, summarizeBoxMoves, type BoxMove } from './box-moves'

const move = (id: string, from: number, to: number): BoxMove => ({ id, from, to })

describe('where the cards of a round moved on the box ladder', () => {
  it('counts the cards that went up, became learned, fell back to box 1 or to new, went one box down or stayed', () => {
    const moves = [move('a', 2, 3), move('b', 1, 2), move('c', 7, 100), move('d', 4, 1), move('e', 3, 0), move('f', 5, 4), move('g', 2, 2), move('h', 100, 1)]
    expect(summarizeBoxMoves(moves)).toEqual({ up: 2, learned: 1, toFirst: 2, toNew: 1, down: 1, same: 1 })
  })

  it('counts nothing for an empty round', () => {
    expect(summarizeBoxMoves([])).toEqual({ up: 0, learned: 0, toFirst: 0, toNew: 0, down: 0, same: 0 })
  })

  it('draws the seven learning boxes and Đã thuộc, and the new column only when a card comes from or goes to new', () => {
    expect(ladderColumns([move('a', 2, 3)])).toEqual([1, 2, 3, 4, 5, 6, 7, 100])
    expect(ladderColumns([move('a', 0, 1)])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 100])
    expect(ladderColumns([move('a', 3, 0)])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 100])
  })
})
