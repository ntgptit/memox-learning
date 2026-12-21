import { z } from 'zod'

import type { CardDraft, CardSideName } from '@/features/catalogue'

export const NO_PART_OF_SPEECH = '__none__'
export const SIDES: readonly CardSideName[] = ['first', 'second']

const sideSchema = z.object({
  text: z.string().refine((value) => value.trim() !== '', 'card.editor.error.textRequired'),
  transcription: z.string(),
  example: z.string(),
  note: z.string(),
  genderIds: z.array(z.number()),
})
export const cardFormSchema = z.object({ first: sideSchema, second: sideSchema, partOfSpeechId: z.string() })

export type CardFormValues = z.infer<typeof cardFormSchema>

export type CardEditorValue = Omit<CardDraft, 'deckId'>

export function emptySide(): CardFormValues['first'] {
  return { text: '', transcription: '', example: '', note: '', genderIds: [] }
}

export function toFormValues(initial: CardEditorValue | undefined): CardFormValues {
  if (initial === undefined) return { first: emptySide(), second: emptySide(), partOfSpeechId: NO_PART_OF_SPEECH }
  const side = (value: CardEditorValue['first']) => ({
    text: value.text,
    transcription: value.transcription ?? '',
    example: value.example ?? '',
    note: value.note ?? '',
    genderIds: [...(value.genderIds ?? [])],
  })
  return { first: side(initial.first), second: side(initial.second), partOfSpeechId: initial.partOfSpeechId == null ? NO_PART_OF_SPEECH : String(initial.partOfSpeechId) }
}

export function toValue(values: CardFormValues): CardEditorValue {
  return { partOfSpeechId: values.partOfSpeechId === NO_PART_OF_SPEECH ? null : Number(values.partOfSpeechId), first: values.first, second: values.second }
}

export function hasSideDetails(initial: CardEditorValue | undefined, side: CardSideName): boolean {
  if (initial === undefined) return false
  const value = initial[side]
  return Boolean(value.transcription || value.example || value.note || value.genderIds?.length) || (side === 'first' && initial.partOfSpeechId != null)
}
