import { optionalText } from '@/shared/lib/optional-text'
import { err, ok, type Result } from '@/shared/lib/result'

export type CardSideName = 'first' | 'second'

export interface CardSideDraft {
  text: string
  transcription?: string | null
  example?: string | null
  note?: string | null
  genderIds?: readonly number[]
}

export interface CardDraft {
  deckId: string
  partOfSpeechId?: number | null
  first: CardSideDraft
  second: CardSideDraft
}

export interface NormalizedCardSide {
  text: string
  transcription: string | null
  example: string | null
  note: string | null
  genderIds: number[]
}

export interface NormalizedCardDraft {
  deckId: string
  partOfSpeechId: number | null
  first: NormalizedCardSide
  second: NormalizedCardSide
}

export type CardDraftIssue = 'first_text_required' | 'second_text_required'

function normalizeSide(side: CardSideDraft): NormalizedCardSide {
  return {
    text: side.text.trim(),
    transcription: optionalText(side.transcription),
    example: optionalText(side.example),
    note: optionalText(side.note),
    genderIds: [...new Set(side.genderIds ?? [])].sort((a, b) => a - b),
  }
}

export function normalizeCardDraft(draft: CardDraft): Result<NormalizedCardDraft, CardDraftIssue[]> {
  const first = normalizeSide(draft.first)
  const second = normalizeSide(draft.second)
  const issues: CardDraftIssue[] = []
  if (first.text === '') issues.push('first_text_required')
  if (second.text === '') issues.push('second_text_required')
  if (issues.length > 0) return err(issues)
  return ok({ deckId: draft.deckId, partOfSpeechId: draft.partOfSpeechId ?? null, first, second })
}

export function duplicateKey(text: string): string {
  return text.normalize('NFC').trim().toLocaleLowerCase()
}
