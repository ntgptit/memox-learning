import type { SupabaseClient } from '@supabase/supabase-js'
import type { EbookAnswerState } from '@memox/ebook-templates/renderer'
import type { EbookAnswerValue, EbookChapterDocument } from '@memox/ebook-templates/schema'
import { useCallback, useMemo, useRef, useState } from 'react'

import type { LocalDatabase } from '@/infrastructure/powersync/use-local-database'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { newId } from '@/shared/lib/ids'
import { createLogger } from '@/shared/logging/logger'

import {
  failedAnswerItemIds,
  persistEbookAnswer,
  persistEbookBlockChecked,
  persistEbookBlockReset,
  type EbookAnswerPersistence,
  type EbookAnswerPersistenceTarget,
} from '../data/ebook-answer-rpc'
import {
  answerSessionKey,
  collectBlockResetTargets,
  computeStoredAnswerTimings,
  gradeAnsweredBlockItems,
  nextMonotonicTimestamp,
  overlaySessionAnswers,
  selectRollbackEntries,
  type SessionAnswerBag,
  type SessionAnswerEntry,
} from '../domain/ebook-answer-session'
import { extractExerciseVersions, mergeRevisionAnswers, type StoredEbookAnswerRow } from '../domain/ebook-progress'

import { useEbookAnswerQueue } from './use-ebook-answer-queue'

const log = createLogger('ebook-answers')
const EMPTY_ANSWERS: Record<string, EbookAnswerState> = {}
const EMPTY_SESSION_MAP: Record<string, SessionAnswerEntry> = {}
const DEFAULT_TEXT_DEBOUNCE_MS = 350
const SAVE_ERROR_TOAST_ID = 'ebook-answer-save-error'
const SAVE_QUEUED_TOAST_ID = 'ebook-answer-save-queued'
const NO_VERSIONS: ReadonlyMap<string, number> = new Map()

export interface UseEbookAnswersOptions {
  database: LocalDatabase | null
  userId: string | null
  ebookId: string
  chapterId: string
  revisionId: string | undefined
  document: EbookChapterDocument | null
  storedAnswerRows: readonly StoredEbookAnswerRow[]
  offlineStatus?: 'online' | 'offline'
  supabaseClient?: SupabaseClient | null
  textDebounceMs?: number
  availableMediaAssetIds?: ReadonlySet<string>
  availableTrackKeys?: ReadonlySet<string>
}

export interface UseEbookAnswersResult {
  answers: Readonly<Record<string, EbookAnswerState>>
  onAnswerChange: (ref: { blockId: string; itemId: string; exerciseVersion: number }, value: EbookAnswerValue) => void
  onCheckBlock: (ref: { blockId: string; exerciseVersion: number }) => void
  onRequestResetBlock: (ref: { blockId: string; exerciseVersion: number }) => void
  onResetBlockImmediate: (ref: { blockId: string; exerciseVersion: number }) => void
}

export function useEbookAnswers({
  database,
  userId,
  ebookId,
  chapterId,
  revisionId,
  document,
  storedAnswerRows,
  offlineStatus = 'offline',
  supabaseClient,
  textDebounceMs = DEFAULT_TEXT_DEBOUNCE_MS,
  availableMediaAssetIds,
  availableTrackKeys,
}: UseEbookAnswersOptions): UseEbookAnswersResult {
  const t = useT()
  const toast = useToast()
  const resolvedClient = supabaseClient !== undefined ? supabaseClient : getSupabaseClient()
  const scopeKey = `${userId ?? ''}:${chapterId}`
  const queue = useEbookAnswerQueue(scopeKey)

  const [sessionBag, setSessionBag] = useState<SessionAnswerBag>({ scopeKey, map: {} })
  const sessionRef = useRef<SessionAnswerBag>({ scopeKey, map: {} })
  const lastEventMsRef = useRef(0)

  const storedMerged = useMemo(
    () => (document === null ? EMPTY_ANSWERS : mergeRevisionAnswers(storedAnswerRows, document)),
    [document, storedAnswerRows],
  )
  const storedTimings = useMemo(() => computeStoredAnswerTimings(storedAnswerRows), [storedAnswerRows])
  const currentVersions = useMemo(() => (document === null ? NO_VERSIONS : extractExerciseVersions(document)), [document])

  const activeSessionMap = sessionBag.scopeKey === scopeKey ? sessionBag.map : EMPTY_SESSION_MAP
  const answers = useMemo(
    () =>
      document === null
        ? EMPTY_ANSWERS
        : overlaySessionAnswers(storedMerged, storedTimings, activeSessionMap, currentVersions),
    [activeSessionMap, currentVersions, document, storedMerged, storedTimings],
  )

  const notifySaveError = useCallback(
    (action: string, error: unknown) => {
      log.warn(`${action} failed`, { error: error instanceof Error ? error.message : String(error) })
      toast.add({
        id: SAVE_ERROR_TOAST_ID,
        title: t('ebooks.answers.saveError'),
        type: 'error',
        priority: 'high',
      })
    },
    [t, toast],
  )

  const notifyPersisted = useCallback(
    (persistence: EbookAnswerPersistence) => {
      if (persistence !== 'device' || offlineStatus !== 'online') return
      toast.add({ id: SAVE_QUEUED_TOAST_ID, title: t('ebooks.answers.saveQueued'), type: 'info' })
    },
    [offlineStatus, t, toast],
  )

  const persistenceTarget = useMemo(
    (): EbookAnswerPersistenceTarget => ({
      offlineStatus,
      client: resolvedClient,
      database,
      userId,
      onServerError: (error) => {
        log.warn('saving ebook answer to the server failed, kept on device', {
          error: error instanceof Error ? error.message : String(error),
        })
      },
    }),
    [database, offlineStatus, resolvedClient, userId],
  )

  const nextTimestamp = useCallback((): { ms: number; iso: string } => {
    const floor = Math.max(lastEventMsRef.current, storedTimings.maxMs)
    const ts = nextMonotonicTimestamp(floor)
    lastEventMsRef.current = ts.ms
    return ts
  }, [storedTimings.maxMs])

  const applySessionEntries = useCallback(
    (entries: readonly SessionAnswerEntry[]) => {
      const baseMap = sessionRef.current.scopeKey === scopeKey ? sessionRef.current.map : {}
      const nextMap: Record<string, SessionAnswerEntry> = { ...baseMap }
      for (const entry of entries) {
        nextMap[answerSessionKey(entry.blockId, entry.itemId, entry.exerciseVersion)] = entry
      }
      const nextBag: SessionAnswerBag = { scopeKey, map: nextMap }
      sessionRef.current = nextBag
      setSessionBag(nextBag)
    },
    [scopeKey],
  )

  const rollbackSessionEntries = useCallback(
    (entries: readonly SessionAnswerEntry[], eventMs: number, error: unknown) => {
      const failed = failedAnswerItemIds(error)
      const scoped = failed === null ? entries : entries.filter((entry) => failed.has(entry.itemId))
      const stillCurrent = selectRollbackEntries(sessionRef.current, scopeKey, scoped, eventMs)
      if (stillCurrent.length > 0) applySessionEntries(stillCurrent)
    },
    [applySessionEntries, scopeKey],
  )

  const readLatestAnswers = useCallback((): Record<string, EbookAnswerState> => {
    if (document === null) return EMPTY_ANSWERS
    const currentMap = sessionRef.current.scopeKey === scopeKey ? sessionRef.current.map : EMPTY_SESSION_MAP
    return overlaySessionAnswers(storedMerged, storedTimings, currentMap, currentVersions)
  }, [currentVersions, document, scopeKey, storedMerged, storedTimings])

  const onAnswerChange = useCallback(
    (ref: { blockId: string; itemId: string; exerciseVersion: number }, value: EbookAnswerValue) => {
      const ts = nextTimestamp()
      applySessionEntries([
        {
          blockId: ref.blockId,
          itemId: ref.itemId,
          exerciseVersion: ref.exerciseVersion,
          state: { value, exerciseVersion: ref.exerciseVersion, checked: false, outdated: false },
          eventMs: ts.ms,
        },
      ])
      if (revisionId === undefined) return
      queue.clearItemTextWrite(ref.blockId, ref.itemId, ref.exerciseVersion)

      const dispatchWrite = (writeRevisionId: string) => {
        void queue
          .enqueueBlockWrite(ref.blockId, () =>
            persistEbookAnswer(persistenceTarget, {
              ebookId,
              chapterId,
              revisionId: writeRevisionId,
              exerciseVersion: ref.exerciseVersion,
              blockId: ref.blockId,
              itemId: ref.itemId,
              value,
              clientEventAt: ts.iso,
              clientEventId: newId(),
            }),
          )
          .then(notifyPersisted)
          .catch((error: unknown) => {
            notifySaveError('saving ebook answer', error)
          })
      }

      if (value.kind === 'text' && textDebounceMs > 0) {
        queue.scheduleTextWrite({ ...ref, revisionId }, textDebounceMs, dispatchWrite)
        return
      }
      dispatchWrite(revisionId)
    },
    [
      applySessionEntries,
      chapterId,
      ebookId,
      nextTimestamp,
      notifyPersisted,
      notifySaveError,
      persistenceTarget,
      queue,
      revisionId,
      textDebounceMs,
    ],
  )

  const onCheckBlock = useCallback(
    (ref: { blockId: string; exerciseVersion: number }) => {
      queue.flushBlockTextWrites(ref.blockId)
      const latestAnswers = readLatestAnswers()
      const gradedItems = gradeAnsweredBlockItems(document, ref.blockId, ref.exerciseVersion, latestAnswers, {
        availableMediaAssetIds,
        availableTrackKeys,
      })
      if (gradedItems.length === 0) return

      const ts = nextTimestamp()
      const gradedEntries = (checked: boolean): SessionAnswerEntry[] =>
        gradedItems.map((item) => ({
          blockId: ref.blockId,
          itemId: item.itemId,
          exerciseVersion: ref.exerciseVersion,
          state: { value: item.value, exerciseVersion: ref.exerciseVersion, checked, outdated: false },
          eventMs: ts.ms,
        }))
      applySessionEntries(gradedEntries(true))

      void queue
        .enqueueBlockWrite(ref.blockId, () =>
          persistEbookBlockChecked(persistenceTarget, {
            ebookId,
            chapterId,
            revisionId,
            blockId: ref.blockId,
            exerciseVersion: ref.exerciseVersion,
            items: gradedItems,
            clientEventAt: ts.iso,
            clientEventId: newId(),
          }),
        )
        .then(notifyPersisted)
        .catch((error: unknown) => {
          rollbackSessionEntries(gradedEntries(false), ts.ms, error)
          notifySaveError('checking ebook block', error)
        })
    },
    [
      applySessionEntries,
      availableMediaAssetIds,
      availableTrackKeys,
      chapterId,
      document,
      ebookId,
      nextTimestamp,
      notifyPersisted,
      notifySaveError,
      persistenceTarget,
      queue,
      readLatestAnswers,
      revisionId,
      rollbackSessionEntries,
    ],
  )

  const performResetBlock = useCallback(
    (ref: { blockId: string; exerciseVersion: number }) => {
      queue.cancelBlockTextWrites(ref.blockId, ref.exerciseVersion)
      const latest = readLatestAnswers()
      const targets = collectBlockResetTargets(ref.blockId, ref.exerciseVersion, latest, storedAnswerRows)
      if (targets.length === 0) return
      const ts = nextTimestamp()
      const entryOf = (itemId: string, state: EbookAnswerState | null): SessionAnswerEntry => ({
        blockId: ref.blockId,
        itemId,
        exerciseVersion: ref.exerciseVersion,
        state,
        eventMs: ts.ms,
      })
      applySessionEntries(targets.map((item) => entryOf(item.itemId, null)))

      void queue
        .enqueueBlockWrite(ref.blockId, () =>
          persistEbookBlockReset(persistenceTarget, {
            ebookId,
            chapterId,
            revisionId,
            blockId: ref.blockId,
            exerciseVersion: ref.exerciseVersion,
            targets,
            clientEventAt: ts.iso,
            clientEventId: newId(),
          }),
        )
        .then(notifyPersisted)
        .catch((error: unknown) => {
          rollbackSessionEntries(
            targets.map((item) => entryOf(item.itemId, latest[`${ref.blockId}:${item.itemId}`] ?? null)),
            ts.ms,
            error,
          )
          notifySaveError('resetting ebook block answers', error)
        })
    },
    [
      applySessionEntries,
      chapterId,
      ebookId,
      nextTimestamp,
      notifyPersisted,
      notifySaveError,
      persistenceTarget,
      queue,
      readLatestAnswers,
      revisionId,
      rollbackSessionEntries,
      storedAnswerRows,
    ],
  )

  return {
    answers,
    onAnswerChange,
    onCheckBlock,
    onRequestResetBlock: performResetBlock,
    onResetBlockImmediate: performResetBlock,
  }
}
