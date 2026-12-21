import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { DeckHasCardsError, DeckLanguagesLockedError, DeckRepository, deckDisplayName, folderDeckIds, selectableParentIds, useDeckList, type Deck } from '@/features/catalogue'
import { activeChoices, languageOptions } from '@/features/languages'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLeaveGuard } from '@/shared/hooks/use-leave-guard'
import type { MessageId } from '@/l10n/messages'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { deckFormSchema, NO_PARENT, toDraft, toFormValues, type DeckFormValues } from '../domain/deck-form-schema'
import { useDeckCoverTerms } from '../hooks/use-deck-cover-terms'
import { DeckFormDialogs } from '../ui/deck-form-dialogs'
import { DeckDetailStatus } from '../ui/deck-detail-view'
import { DeckFormView } from '../ui/deck-form-view'

const log = createLogger('deck-form')
const NO_DECKS: readonly string[] = []

type DeckListData = Extract<ReturnType<typeof useDeckList>, { status: 'ready' }>['data']

export type DeckFormScreenProps = ({ mode: 'create'; parentId: string | null } | { mode: 'edit'; deckId: string }) & {
  onSaved: (deckId: string) => void
}

function initialValues(props: DeckFormScreenProps, decks: readonly Deck[], pairs: readonly { firstLanguageId: number; secondLanguageId: number }[]): DeckFormValues {
  if (props.mode === 'edit') return toFormValues(decks.find((deck) => deck.id === props.deckId))
  const parent = props.parentId === null ? undefined : decks.find((deck) => deck.id === props.parentId)
  const pair = parent ?? pairs[0]
  return toFormValues({ parentId: parent?.id ?? null, firstLanguageId: pair?.firstLanguageId, secondLanguageId: pair?.secondLanguageId })
}

export function DeckFormScreen(props: DeckFormScreenProps) {
  const database = useLocalDatabase()
  const list = useDeckList(database)
  if (list.status === 'error') return <DeckDetailStatus status="error" />
  if (list.status === 'loading') return <DeckDetailStatus status="loading" />
  if (props.mode === 'edit' && !list.data.decks.some((deck) => deck.id === props.deckId)) return <DeckDetailStatus status="missing" />
  return <DeckFormEditor {...props} data={list.data} />
}

function DeckFormEditor({ data, ...props }: DeckFormScreenProps & { data: DeckListData }) {
  const t = useT()
  const toast = useToast()
  const { locale } = useIntl()
  const { state } = useAuth()
  const ownerId = state.status === 'signedIn' ? state.session.user.id : ''
  const database = useLocalDatabase()
  const editedId = props.mode === 'edit' ? props.deckId : null
  const edited = data.decks.find((deck) => deck.id === editedId) ?? null
  const [defaultValues] = useState(() => initialValues(props, data.decks, data.pairs))
  const form = useForm<DeckFormValues>({ resolver: zodResolver(deckFormSchema), defaultValues })
  const [submitting, setSubmitting] = useState(false)
  const [languageChange, setLanguageChange] = useState<DeckFormValues | null>(null)
  const saved = useRef(false)

  const dirty = form.formState.isDirty
  const guard = useLeaveGuard(() => dirty && !saved.current)

  const languages = useMemo(() => {
    const codes = new Map(data.languages.map((language) => [String(language.id), language.code]))
    const choices = activeChoices(data.languages, new Set([defaultValues.firstLanguageId, defaultValues.secondLanguageId]))
    return languageOptions(choices, locale).map((option) => ({ ...option, code: codes.get(option.id) }))
  }, [data, locale, defaultValues])
  const coverTerms = useDeckCoverTerms(database, editedId === null ? NO_DECKS : [editedId])
  const parents = useMemo(() => {
    const withCards = new Set(data.deckIdsWithCards)
    const allowed = new Set(selectableParentIds(editedId, data.decks))
    const currentParent = edited?.parentId ?? null
    return data.decks.filter((deck) => allowed.has(deck.id) && (!withCards.has(deck.id) || deck.id === currentParent)).map((deck) => ({ id: deck.id, label: deckDisplayName(deck) }))
  }, [data, editedId, edited])

  const hasSubDecks = editedId !== null && data.decks.some((deck) => deck.parentId === editedId)
  const folderIds = folderDeckIds(data.decks, new Set(data.deckIdsWithCards))
  const parentLocked = props.mode === 'create' && props.parentId !== null && data.deckIdsWithCards.includes(props.parentId)
  const notice: MessageId | null = data.languages.length === 0 ? 'deck.create.noLanguages' : parentLocked ? 'deck.create.hasCards' : null

  const save = (values: DeckFormValues) => {
    if (database === null) return
    setSubmitting(true)
    const repository = new DeckRepository(database)
    const draft = toDraft(values)
    const work = props.mode === 'create' ? repository.create(ownerId, draft).then((deck) => deck.id) : repository.update(props.deckId, draft).then(() => props.deckId)
    work.then(
      (id) => {
        saved.current = true
        toast.add({ title: t(props.mode === 'create' ? 'deck.create.saved' : 'deck.edit.saved'), type: 'success' })
        props.onSaved(id)
      },
      (error: unknown) => {
        setSubmitting(false)
        log.error('saving the deck failed', error)
        const title = error instanceof DeckHasCardsError ? 'deck.create.hasCards' : error instanceof DeckLanguagesLockedError ? 'deck.form.languagesLocked' : 'deck.create.failed'
        toast.add({ title: t(title), type: 'error', priority: 'high' })
      },
    )
  }
  const submit = (values: DeckFormValues) => {
    const languagesChanged = edited !== null && (Number(values.firstLanguageId) !== Number(edited.firstLanguageId) || Number(values.secondLanguageId) !== Number(edited.secondLanguageId))
    if (languagesChanged && data.deckIdsWithCards.includes(edited.id)) setLanguageChange(values)
    else save(values)
  }
  const backDeckId = props.mode === 'edit' ? props.deckId : props.parentId
  const cardCount = edited === null ? 0 : (data.decks.find((deck) => deck.id === edited.id)?.summary.cardCount ?? 0)

  return (
    <>
      <DeckFormView
        mode={props.mode}
        form={form}
        languages={languages}
        parents={parents}
        languagesLocked={hasSubDecks}
        submitting={submitting}
        onSubmit={submit}
        backDeckId={backDeckId === NO_PARENT ? null : backDeckId}
        notice={notice}
        previewMeta={cardCount === 0 ? t('deck.row.empty') : t('deck.home.cards', { count: cardCount })}
        previewTerms={editedId === null ? [] : (coverTerms.get(editedId) ?? [])}
        previewSeedId={editedId ?? 'new-deck'}
        previewKind={editedId !== null && folderIds.has(editedId) ? 'folder' : 'deck'}
        deckId={editedId}
      />
      <DeckFormDialogs
        leaving={guard.blocked}
        onStay={guard.stay}
        onLeave={guard.leave}
        languageChange={languageChange !== null}
        onLanguageChangeCancel={() => setLanguageChange(null)}
        onLanguageChangeConfirm={() => {
          if (languageChange !== null) save(languageChange)
          setLanguageChange(null)
        }}
      />
    </>
  )
}
