import { describe, expect, it } from 'vitest'

import type { CardWithSides } from '@/features/catalogue'

import { deckCardRow } from './deck-card-rows'

const NOW = new Date('2026-12-10T12:00:00Z')
const DAY = 86_400_000

function card(overrides: Partial<CardWithSides> = {}): CardWithSides {
  const side = (text: string) => ({ id: `${text}-side`, text, transcription: null, example: null, note: null, genderIds: [] })
  return {
    id: 'c1',
    deckId: 'd1',
    partOfSpeechId: null,
    first: side('김치찌개'),
    second: side('canh kim chi'),
    boxPosition: null,
    isExcluded: false,
    isUnboxed: false,
    lastAnsweredAt: null,
    reviewIntervalMs: null,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  }
}

describe('deckCardRow (S16 card rows)', () => {
  it('names a card without progress new, at mastery 0', () => {
    expect(deckCardRow(card(), NOW)).toMatchObject({ id: 'c1', word: '김치찌개', meaning: 'canh kim chi', status: { kind: 'new' }, masteryPercent: 0 })
  })

  it('names a due card "due" before its box (ST-C-DECK-DETAIL-LOADED)', () => {
    const due = card({ boxPosition: 3, lastAnsweredAt: new Date(NOW.getTime() - 3 * DAY).toISOString(), reviewIntervalMs: DAY })
    expect(deckCardRow(due, NOW).status).toEqual({ kind: 'due' })
  })

  it('names a learning card not yet due by its box, with its share of the boxes', () => {
    const later = card({ boxPosition: 4, lastAnsweredAt: NOW.toISOString(), reviewIntervalMs: 7 * DAY })
    expect(deckCardRow(later, NOW)).toMatchObject({ status: { kind: 'box', box: 4 }, masteryPercent: 57 })
  })

  it('names a learned card learned, at 100', () => {
    expect(deckCardRow(card({ boxPosition: 100, lastAnsweredAt: NOW.toISOString(), reviewIntervalMs: 365 * DAY }), NOW)).toMatchObject({ status: { kind: 'learned' }, masteryPercent: 100 })
  })

  it('names a card left out of review excluded, whatever its box (ST-C-DECK-DETAIL-EXCLUDED-CARD)', () => {
    const excluded = card({ isExcluded: true, boxPosition: 3, lastAnsweredAt: new Date(NOW.getTime() - 3 * DAY).toISOString(), reviewIntervalMs: DAY })
    expect(deckCardRow(excluded, NOW)).toMatchObject({ status: { kind: 'excluded' }, masteryPercent: 0 })
  })
})
