import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useIntl } from 'react-intl'

import { useAuth } from '@/features/auth'
import { CARD_EDITOR_TABLES, CardRepository, DeckHasSubDecksError, deckDisplayName, readCardEditor, readDeckTargets, type CardSideName } from '@/features/catalogue'
import { activeChoices, catalogueLabel } from '@/features/languages'
import { usePreferenceValues } from '@/features/preferences'
import { ProgressMaintenanceRepository } from '@/features/srs'
import { useLocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { useLeaveGuard } from '@/shared/hooks/use-leave-guard'
import { useLiveRead } from '@/shared/hooks/use-live-read'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { languageDisplayName } from '@/shared/lib/language-name'
import { createLogger } from '@/shared/logging/logger'

import { cardFormSchema, toFormValues, toValue, type CardFormValues } from '../domain/card-form-schema'
import { useLastAddedCardStore } from '../stores/last-added-card-store'
import { CardEditorDialogs, type CardEditorDialog } from '../ui/card-editor-dialogs'
import { CardEditorStatus } from '../ui/card-editor-status'
import { CardFormView } from '../ui/card-form-view'

const log = createLogger('card-editor')

export type CardEditorScreenProps = {
  deckId: string
  cardId: string | null
  onOpenDeck: (deckId: string) => void
}
type EditorData = Awaited<ReturnType<typeof readCardEditor>> & { deckIdsWithSubDecks: ReadonlySet<string>; deckNames: ReadonlyMap<string, string> }

async function readEditor(database: Parameters<typeof readCardEditor>[0], deckId: string, cardId: string | null): Promise<EditorData> {
  const [editor, targets] = await Promise.all([readCardEditor(database, deckId, cardId), readDeckTargets(database)])
  return {
    ...editor,
    deckIdsWithSubDecks: new Set(targets.decks.flatMap((deck) => (deck.parentId === null ? [] : [deck.parentId]))),
    deckNames: new Map(targets.decks.map((deck) => [deck.id, deckDisplayName(deck)])),
  }
}

export function CardEditorScreen({ deckId, cardId, onOpenDeck }: CardEditorScreenProps) {
  const database = useLocalDatabase()
  const read = useLiveRead(database, (db) => readEditor(db, deckId, cardId), [...CARD_EDITOR_TABLES, 'cards', 'card_sides'], undefined, `${deckId}:${cardId ?? ''}`)
  if (read.status === 'error') return <CardEditorStatus status="error" deckId={deckId} />
  if (read.status === 'loading') return <CardEditorStatus status="loading" deckId={deckId} />
  if (read.data.deck === null || (cardId !== null && read.data.card === null)) return <CardEditorStatus status="missing" deckId={deckId} />
  return <CardEditor key={cardId ?? 'new'} deckId={deckId} cardId={cardId} onOpenDeck={onOpenDeck} data={read.data} />
}

function CardEditor({ deckId, cardId, onOpenDeck, data }: CardEditorScreenProps & { data: EditorData }) {
  const t = useT()
  const toast = useToast()
  const { state } = useAuth()
  const ownerId = state.status === 'signedIn' ? state.session.user.id : ''
  const database = useLocalDatabase()
  const mode = cardId === null ? 'new' : 'edit'
  const card = data.card
  const [defaultValues] = useState(() => toFormValues(card === null ? undefined : { partOfSpeechId: card.partOfSpeechId, first: card.first, second: card.second }))
  const form = useForm<CardFormValues>({ resolver: zodResolver(cardFormSchema), defaultValues })
  const [submitting, setSubmitting] = useState(false)
  const [addedCount, setAddedCount] = useState(0)
  const [dialog, setDialog] = useState<CardEditorDialog>(null)
  const [pending, setPending] = useState(false)
  const [duplicates, setDuplicates] = useState<ReadonlySet<CardSideName>>(new Set())
  const leaving = useRef(false)
  const dirty = form.formState.isDirty
  const guard = useLeaveGuard(() => dirty && !leaving.current)

  const preferences = usePreferenceValues(database)
  const checkDuplicates = preferences.status !== 'ready' || preferences.data['card.duplicates.check']
  const allDecks = preferences.status === 'ready' && preferences.data['card.duplicates.all_decks']
  const [first, second] = useWatch({ control: form.control, name: ['first.text', 'second.text'] })
  const nothingTyped = first.trim() === '' && second.trim() === ''
  useEffect(() => {
    if (database === null || !checkDuplicates || nothingTyped) return
    const timer = window.setTimeout(() => {
      const draft = { deckId, ...toValue(form.getValues()) }
      new CardRepository(database).findDuplicates(draft, cardId ?? undefined, { allDecks }).then(
        (matches) => setDuplicates(new Set(matches.map((match) => match.side))),
        (error: unknown) => log.warn('checking for duplicates failed', error),
      )
    }, 300)
    return () => window.clearTimeout(timer)
  }, [database, deckId, cardId, first, second, form, checkDuplicates, allDecks, nothingTyped])
  const { locale } = useIntl()
  const sideName = useCallback((language: { name: string; code: string } | null | undefined) => (language ? languageDisplayName(language.code, locale, language.name) : ''), [locale])
  const shownDuplicates = nothingTyped || !checkDuplicates ? new Set<CardSideName>() : duplicates

  const sides = useMemo(() => {
    const gendersOf = (rows: typeof data.firstGenders, kept: readonly number[]) => activeChoices(rows, new Set(kept.map(String))).map((row) => ({ id: Number(row.id), name: catalogueLabel('gender', row, locale, t) }))
    return {
      first: { name: sideName(data.firstLanguage), code: data.firstLanguage?.code ?? 'und', genders: gendersOf(data.firstGenders, defaultValues.first.genderIds) },
      second: { name: sideName(data.secondLanguage), code: data.secondLanguage?.code ?? 'und', genders: gendersOf(data.secondGenders, defaultValues.second.genderIds) },
    }
  }, [data, t, sideName, locale, defaultValues])
  const partsOfSpeech = useMemo(
    () => activeChoices(data.partsOfSpeech, new Set([defaultValues.partOfSpeechId])).map((part) => ({ id: Number(part.id), name: catalogueLabel('partOfSpeech', part, locale, t) })),
    [data, t, locale, defaultValues],
  )
  const deck = data.deck!
  const hasSubDecks = data.deckIdsWithSubDecks.has(deckId)
  const moveTargets = data.moveTargets.filter((target) => !data.deckIdsWithSubDecks.has(target.id)).map((target) => ({ id: target.id, name: data.deckNames.get(target.id) ?? deckDisplayName(target) }))
  const backToDeck = () => {
    leaving.current = true
    onOpenDeck(deckId)
  }
  const failed = (message: string, error: unknown) => {
    log.error(message, error)
    toast.add({ title: t(error instanceof DeckHasSubDecksError ? 'card.editScreen.hasSubDecks' : 'card.editScreen.failed'), type: 'error', priority: 'high' })
  }

  const create = async (values: CardFormValues) => {
    if (database === null) return null
    setSubmitting(true)
    try {
      const created = await new CardRepository(database).create(ownerId, { deckId, ...toValue(values) })
      useLastAddedCardStore.getState().remember(deckId, created.id)
      return created
    } catch (error) {
      failed('adding the card failed', error)
      return null
    } finally {
      setSubmitting(false)
    }
  }
  const addAndStay = async (values: CardFormValues) => {
    if ((await create(values)) === null) return
    setAddedCount((count) => count + 1)
    form.reset(toFormValues(undefined))
    form.setFocus('first.text')
  }
  const addAndClose = async (values: CardFormValues) => {
    if ((await create(values)) !== null) backToDeck()
  }
  const save = (values: CardFormValues) => {
    if (database === null || cardId === null) return
    setSubmitting(true)
    new CardRepository(database).update(cardId, { deckId, ...toValue(values) }).then(
      () => {
        toast.add({ title: t('card.editScreen.saved'), type: 'success' })
        backToDeck()
      },
      (error: unknown) => {
        setSubmitting(false)
        failed('saving the card failed', error)
      },
    )
  }
  const run = (work: () => Promise<void>) => {
    setPending(true)
    work().finally(() => {
      setPending(false)
      setDialog(null)
    })
  }
  const menu =
    card === null || database === null
      ? undefined
      : {
          excluded: card.isExcluded,
          onExcludedChange: (excluded: boolean) => void new ProgressMaintenanceRepository(database).setExcluded([card.id], excluded).catch((error: unknown) => failed('excluding the card failed', error)),
          onMove: () => setDialog('move'),
          onRelearn: () => setDialog('relearn'),
          onDelete: () => setDialog('delete'),
        }

  return (
    <>
      <CardFormView
        mode={mode}
        form={form}
        deckId={deckId}
        deckName={deckDisplayName(deck)}
        sides={sides}
        partsOfSpeech={partsOfSpeech}
        duplicates={shownDuplicates}
        submitting={submitting}
        addedCount={addedCount}
        notice={mode === 'new' && hasSubDecks ? 'card.editScreen.hasSubDecks' : null}
        onSubmit={(values) => (mode === 'new' ? void addAndStay(values) : save(values))}
        onSaveAndClose={(values) => void addAndClose(values)}
        menu={menu}
      />
      <CardEditorDialogs
        dialog={dialog}
        pending={pending}
        onClose={() => setDialog(null)}
        moveTargets={moveTargets}
        dirty={dirty}
        onMove={(target) =>
          run(async () => {
            if (database === null || cardId === null) return
            try {
              await new CardRepository(database).moveToDeck(cardId, target)
              toast.add({ title: t('card.move.moved'), type: 'success' })
              leaving.current = true
              onOpenDeck(target)
            } catch (error) {
              failed('moving the card failed', error)
            }
          })
        }
        onRelearn={() =>
          run(async () => {
            if (database === null || cardId === null) return
            try {
              await new ProgressMaintenanceRepository(database).relearn([cardId])
              toast.add({ title: t('card.bulk.relearned', { count: 1 }), type: 'success' })
            } catch (error) {
              failed('learning the card again failed', error)
            }
          })
        }
        onDelete={() =>
          run(async () => {
            if (database === null || cardId === null) return
            try {
              await new CardRepository(database).delete(cardId)
              toast.add({ title: t('card.editScreen.deleted'), type: 'success' })
              backToDeck()
            } catch (error) {
              failed('deleting the card failed', error)
            }
          })
        }
        leaving={guard.blocked}
        leavingDuplicate={shownDuplicates.size > 0}
        onStay={guard.stay}
        onLeave={guard.leave}
      />
    </>
  )
}
