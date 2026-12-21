import { cardLearningStage, isDeckCardDue, type CardWithSides } from '@/features/catalogue'

import { cardMasteryPercent } from '../domain/card-mastery'

export type DeckCardStatus = { kind: 'due' } | { kind: 'new' } | { kind: 'learned' } | { kind: 'excluded' } | { kind: 'box'; box: number }

export interface DeckCardRowModel {
  id: string
  word: string
  meaning: string
  transcription?: string | null
  note?: string | null
  status: DeckCardStatus | null
  masteryPercent: number
}

function statusOf(card: CardWithSides, now: Date): DeckCardStatus | null {
  const stage = cardLearningStage(card)
  if (stage === 'excluded') return { kind: 'excluded' }
  if (isDeckCardDue(card, now)) return { kind: 'due' }
  if (stage === 'new' || stage === 'learned') return { kind: stage }
  return stage === null ? null : { kind: 'box', box: card.boxPosition ?? 0 }
}

export function deckCardRow(card: CardWithSides, now: Date): DeckCardRowModel {
  return {
    id: card.id,
    word: card.first.text,
    meaning: card.second.text,
    transcription: card.first.transcription,
    note: card.first.note ?? card.second.note,
    status: statusOf(card, now),
    masteryPercent: cardMasteryPercent(cardLearningStage(card), card.boxPosition ?? 0),
  }
}
