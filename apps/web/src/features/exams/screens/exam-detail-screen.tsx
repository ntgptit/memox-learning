import { useCallback, useEffect, useMemo, useState } from 'react'
import { useIntl } from 'react-intl'

import { cloneDeck, getPreview } from '@/features/curated'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useFrameTitle } from '@/shared/hooks/use-frame-title'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'

import type { ExamBackend } from '../data/exam-backend'
import type { Scope } from '../domain/exam-model'
import { draftFromPreferences } from '../domain/start-settings'
import { pruneAttemptAnnotations } from '../hooks/use-exam-annotations'
import { useExamBackend } from '../hooks/use-exam-backend'
import { useExamDownload } from '../hooks/use-exam-download'
import { useExamPreferences } from '../hooks/use-exam-preferences'
import { useExamList, useExamRead } from '../hooks/use-exam-read'
import { useMyAssignment } from '../hooks/use-my-assignment'
import { useRememberExamFormat } from '../hooks/use-remember-exam-format'
import { ExamAttemptsTab, ExamWordsTab, type ExamWordsState } from '../ui/exam-attempts-tab'
import { ExamDetailView, type AssignmentNotice, type ExamTab } from '../ui/exam-detail-view'
import { ExamOverviewTab } from '../ui/exam-overview-tab'

import { overviewFigures, startChoices } from './exam-detail-model'
import { rememberStartDraft, useExamStart } from './use-exam-start'

export interface ExamDetailScreenProps {
  examId: string
  tab: ExamTab
  onTabChange: (tab: ExamTab) => void
  assignmentId: string | null
  onStarted: (attemptId: string) => void
}

function useExamWords(deckId: string | null): ExamWordsState {
  const [read, setRead] = useState<{ deckId: string; state: ExamWordsState } | null>(null)
  useEffect(() => {
    const client = getSupabaseClient()
    if (deckId === null || client === null) return
    let live = true
    getPreview(client, deckId).then(
      (preview) =>
        live &&
        setRead({ deckId, state: preview === null ? { status: 'unavailable' } : { status: 'ready', total: preview.cardCount, words: preview.cards.map((card) => ({ term: card.firstText, meaning: card.secondText })) } }),
      () => live && setRead({ deckId, state: { status: 'unavailable' } }),
    )
    return () => {
      live = false
    }
  }, [deckId])
  if (deckId === null || getSupabaseClient() === null) return { status: 'unavailable' }
  return read?.deckId === deckId ? read.state : { status: 'loading' }
}

export function ExamDetailScreen({ examId, tab, onTabChange, assignmentId, onStarted }: ExamDetailScreenProps) {
  const t = useT()
  const intl = useIntl()
  const online = useOnlineStatus()
  const backend = useExamBackend()
  const readOverview = useCallback(
    async (exams: ExamBackend) => {
      const [overview, formats, marks] = await Promise.all([exams.getOverview(examId), exams.listFormats(), exams.listMyMarks(examId)])
      return { overview, formatName: formats.find((format) => format.id === overview?.formatId)?.name ?? null, marks }
    },
    [examId],
  )
  const readAttempts = useCallback((exams: ExamBackend) => exams.listMyAttempts({ examId }), [examId])
  const { state, reload } = useExamRead(readOverview, 'the exam page')
  const attempts = useExamList(readAttempts)
  const data = state.status === 'ready' ? state.value : null
  const overview = data?.overview ?? null
  useFrameTitle(overview?.title)
  useRememberExamFormat(overview === null ? null : { formatId: overview.formatId })
  const download = useExamDownload(overview?.version.id ?? null)
  const myAssignment = useMyAssignment(assignmentId)
  const words = useExamWords(overview?.version.features.vocabularyDeckId ?? null)
  const [scope, setScope] = useState<Scope>('full')
  const [now] = useState(() => Date.now())

  const usable = myAssignment.status === 'ready' && myAssignment.assignment.versionId === overview?.version.id && myAssignment.assignment.attemptsLeft !== 0 ? myAssignment.assignment : null
  const assignmentAttempt = usable === null ? undefined : { id: usable.id, mode: usable.mode, opensAt: usable.opensAt }
  const examPreferences = useExamPreferences()
  const flow = useExamStart(overview?.version.id ?? null, download, assignmentAttempt, onStarted, (draft) => rememberStartDraft(examPreferences.save, draft))

  const choices = useMemo(() => {
    if (overview === null) return []
    const all = startChoices(overview)
    return usable === null ? all : all.filter((choice) => choice.mode === usable.mode && (usable.mode === 'practice' || choice.skill === null))
  }, [overview, usable])

  const assignment: AssignmentNotice = (() => {
    if (myAssignment.status === 'missing') return { status: 'missing' }
    if (myAssignment.status !== 'ready') return { status: 'none' }
    const given = myAssignment.assignment
    const due = given.dueAt === null ? t('exam.assignment.noDue') : t('exam.assignment.due', { date: intl.formatDate(given.dueAt, { dateStyle: 'medium' }) })
    const left = given.attemptsLeft === null ? t('exam.assignment.unlimited') : t('exam.assignment.attemptsLeft', { count: given.attemptsLeft })
    const note =
      given.versionId !== overview?.version.id ? t('exam.assignment.otherVersion') : given.attemptsLeft === 0 ? t('exam.assignment.noneLeft') : given.opensAt !== null && Date.parse(given.opensAt) > now ? t('exam.assignment.notOpen', { date: intl.formatDate(given.opensAt, { dateStyle: 'medium', timeStyle: 'short' }) }) : null
    return { status: 'ready', label: t('exam.assignment.label', { className: given.className }), detail: note ?? `${due}, ${left}`, blocked: null }
  })()

  const scopes: Scope[] = overview === null || overview.version.sections.length < 2 ? ['full'] : ['full', ...overview.version.sections.map((section) => section.skill)]
  const attemptRows = attempts.state.status === 'ready' ? attempts.state.rows : []

  const discard = async (attemptId: string) => {
    if (backend === null) throw new Error('the exam backend is not ready')
    await backend.discardAttempt(attemptId)
    pruneAttemptAnnotations(attemptId)
    if (backend.watch === undefined) {
      reload()
      attempts.reload()
    }
  }

  return (
    <ExamDetailView
      status={state.status === 'ready' ? (overview === null ? 'notFound' : 'ready') : state.status}
      online={online}
      onRetry={reload}
      overview={overview}
      formatName={data?.formatName ?? null}
      choices={choices}
      running={usable === null ? (overview?.open[0] ?? null) : null}
      onStartRequest={flow.request}
      download={download.state}
      mediaProgress={download.mediaProgress}
      mediaCached={download.mediaCached}
      offlineMediaBytes={download.offlineMediaBytes}
      mediaError={download.mediaError}
      softLimitConfirm={{ usedBytes: flow.softLimitBytes, onDismiss: flow.dismissSoftLimit, onConfirm: flow.confirmSoftLimit }}
      onDownloadRequest={() => flow.setDownloadOpen(true)}
      onRemoveDownload={download.remove}
      assignment={assignment}
      tab={tab}
      onTabChange={onTabChange}
      historyCount={attemptRows.length}
      overviewTab={
        overview === null ? null : (
          <ExamOverviewTab figures={overviewFigures(overview, scope)} scope={scope} onScopeChange={setScope} scopes={scopes} review={overview.review} marks={data?.marks ?? []} />
        )
      }
      historyTab={<ExamAttemptsTab status={attempts.state.status} online={online} onRetry={attempts.reload} attempts={attemptRows} onDiscard={discard} />}
      wordsTab={
        <ExamWordsTab
          words={words}
          lang="ko"
          onCopy={async () => {
            const client = getSupabaseClient()
            const deckId = overview?.version.features.vocabularyDeckId ?? null
            if (client === null || deckId === null) throw new Error('no vocabulary deck to copy')
            await cloneDeck(client, deckId)
          }}
        />
      }
      startDialog={{
        open: flow.startOpen,
        onOpenChange: flow.setStartOpen,
        title: overview?.title ?? '',
        options: choices,
        initial: draftFromPreferences(examPreferences.preferences, choices, flow.initial),
        onStart: flow.start,
        pending: flow.pending,
        error: flow.error === null ? null : t(flow.error),
      }}
      runningDialog={{ ...flow.running, error: flow.running.error === null ? null : t(flow.running.error) }}
      downloadDialog={{ open: flow.downloadOpen, onOpenChange: flow.setDownloadOpen, onFetch: flow.fetch, online }}
    />
  )
}
