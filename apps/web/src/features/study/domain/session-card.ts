import type { FlashcardFace } from '@/shared/lib/card-typography'

export interface SessionCard {
  cardId: string
  front: FlashcardFace
  back: FlashcardFace
  partOfSpeech?: string
}
