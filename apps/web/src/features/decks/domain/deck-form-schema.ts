import { z } from 'zod'

import { DECK_NAME_MAX_LENGTH, deckNameLength, type DeckDraft } from '@/features/catalogue'

export const NO_PARENT = '__root__'

const deckName = z.string().refine((value) => deckNameLength(value.trim()) <= DECK_NAME_MAX_LENGTH, 'deck.form.error.nameTooLong')

export const deckFormSchema = z
  .object({
    firstName: deckName,
    secondName: deckName,
    firstLanguageId: z.string().min(1, 'deck.form.error.languageRequired'),
    secondLanguageId: z.string().min(1, 'deck.form.error.languageRequired'),
    parentId: z.string(),
    author: z.string(),
    place: z.string(),
    note: z.string(),
    link: z
      .string()
      .trim()
      .refine((value) => value === '' || /^https?:\/\/\S+$/i.test(value), 'deck.form.error.linkInvalid'),
    illustrationKey: z.number().int().min(1).max(30).nullable(),
  })
  .refine((values) => values.firstName.trim() !== '', {
    path: ['firstName'],
    message: 'deck.form.error.nameRequired',
  })

export type DeckFormValues = z.infer<typeof deckFormSchema>

export interface DeckFormOption {
  id: string
  label: string
  code?: string
}

export function toFormValues(initial: Partial<DeckDraft> | undefined): DeckFormValues {
  const hasFirst = (initial?.firstName?.trim() ?? '') !== ''
  return {
    firstName: (hasFirst ? initial?.firstName : initial?.secondName) ?? '',
    secondName: hasFirst ? (initial?.secondName ?? '') : '',
    firstLanguageId: initial?.firstLanguageId === undefined ? '' : String(initial.firstLanguageId),
    secondLanguageId: initial?.secondLanguageId === undefined ? '' : String(initial.secondLanguageId),
    parentId: initial?.parentId ?? NO_PARENT,
    author: initial?.author ?? '',
    place: initial?.place ?? '',
    note: initial?.note ?? '',
    link: initial?.link ?? '',
    illustrationKey: initial?.illustrationKey ?? null,
  }
}

export function toDraft(values: DeckFormValues): DeckDraft {
  return {
    firstName: values.firstName,
    secondName: values.secondName,
    firstLanguageId: Number(values.firstLanguageId),
    secondLanguageId: Number(values.secondLanguageId),
    parentId: values.parentId === NO_PARENT ? null : values.parentId,
    author: values.author,
    place: values.place,
    note: values.note,
    link: values.link,
    illustrationKey: values.illustrationKey,
  }
}

export const hasDetails = (initial: Partial<DeckDraft> | undefined): boolean => Boolean(initial?.author || initial?.place || initial?.note || initial?.link)

