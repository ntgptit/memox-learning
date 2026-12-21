import { useState } from 'react'

import { usePermission } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import type { MessageId } from '@/l10n/messages'
import { errorCode } from '@/shared/errors/error-code'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { deleteFrame, saveFrame, setFrameStatus } from '../data/exam-frames-admin'
import { checkExamFrameDraft, draftFromFrame, emptyExamFrameDraft, replacedFrame, type ExamFrame, type ExamFrameDraft, type ExamFrameProblem } from '../domain/exam-frame'
import { useExamCatalogue } from '../hooks/use-exam-catalogue'
import { useExamFrames } from '../hooks/use-exam-frames'
import { ExamFrameConfirm, type FrameConfirmKind } from '../ui/exam-frame-confirm'
import { ExamFrameDialog } from '../ui/exam-frame-dialog'
import type { ExamFramesFilterValue } from '../ui/exam-frames-filter'
import { ExamFramesView } from '../ui/exam-frames-view'

const log = createLogger('admin-exam-frames')

const EMPTY: readonly ExamFrame[] = []

const DONE: Readonly<Record<FrameConfirmKind, MessageId>> = {
  activate: 'admin.exams.frames.activated',
  retire: 'admin.exams.frames.retired',
  delete: 'admin.exams.frames.deleted',
}

export function ExamFramesScreen() {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const canEdit = usePermission('exams.catalogue.manage')
  const { state, reload } = useExamFrames()
  const frames = state.status === 'ready' ? state.value : EMPTY
  const [draft, setDraft] = useState<ExamFrameDraft | null>(null)
  const [problems, setProblems] = useState<readonly ExamFrameProblem[]>([])
  const [asking, setAsking] = useState<{ kind: FrameConfirmKind; frame: ExamFrame } | null>(null)
  const [pending, setPending] = useState(false)
  const [filter, setFilter] = useState<ExamFramesFilterValue>({ formatId: null, skill: null })
  const frameFormats = [...new Map(frames.map((frame) => [frame.formatId, { id: frame.formatId, name: frame.formatName }])).values()]
  const shown = frames.filter((frame) => (filter.formatId === null || frame.formatId === filter.formatId) && (filter.skill === null || frame.skill === filter.skill))
  const catalogue = useExamCatalogue().state
  const formats = catalogue.status === 'ready' ? catalogue.value.formats.map((format) => ({ id: format.id, name: format.name })) : []
  const nameOf = (frame: ExamFrame) =>
    t('admin.exams.frames.fullName', {
      format: frame.formatName,
      skill: t(frame.skill === 'listening' ? 'admin.exams.skills.listening' : 'admin.exams.skills.reading'),
      edition: frame.edition ?? t('admin.exams.frames.noEdition'),
      version: frame.version,
    })

  const open = (next: ExamFrameDraft) => {
    setProblems([])
    setDraft(next)
  }

  const save = () => {
    if (draft === null) return
    const checked = checkExamFrameDraft(draft)
    if (!checked.ok) return setProblems(checked.problems)
    const client = getSupabaseClient()
    if (client === null) return
    setProblems([])
    setPending(true)
    saveFrame(client, draft.id, checked.input)
      .then(() => {
        toast.add({ title: t(draft.status === 'active' ? 'admin.exams.frames.versioned' : 'admin.exams.frames.saved'), type: 'success' })
        setDraft(null)
        reload()
      })
      .catch((error: unknown) => {
        log.warn('saving an exam frame failed', error)
        const code = errorCode(error)
        toast.add({ title: t(code === '23514' ? 'admin.exams.frames.failed.rule' : code === '42501' ? 'admin.exams.frames.failed.forbidden' : 'admin.exams.frames.saveFailed'), type: 'error', priority: 'high' })
      })
      .finally(() => setPending(false))
  }

  const confirm = () => {
    const client = getSupabaseClient()
    if (client === null || asking === null) return
    const { kind, frame } = asking
    setPending(true)
    const write = kind === 'delete' ? deleteFrame(client, frame.id) : setFrameStatus(client, frame.id, kind === 'activate' ? 'active' : 'retired')
    write
      .then(() => toast.add({ title: t(DONE[kind]), type: 'success' }))
      .catch((error: unknown) => {
        log.warn('changing an exam frame failed', error)
        const refused = errorCode(error) === '23514'
        toast.add({ title: t(refused ? (kind === 'delete' ? 'admin.exams.frames.failed.delete' : kind === 'activate' ? 'admin.exams.frames.failed.activate' : 'admin.exams.frames.failed.rule') : 'admin.exams.frames.saveFailed'), type: 'error', priority: 'high' })
      })
      .finally(() => {
        setPending(false)
        setAsking(null)
        reload()
      })
  }

  const replaced = asking?.kind === 'activate' ? replacedFrame(frames, asking.frame) : undefined

  return (
    <ExamFramesView
      status={state.status === 'error' ? (online ? 'error' : 'offline') : state.status}
      frames={shown}
      formats={frameFormats}
      filter={filter}
      onFilterChange={setFilter}
      canEdit={canEdit}
      onRetry={reload}
      onAdd={() => open(emptyExamFrameDraft(formats[0]?.id ?? ''))}
      onEdit={(frame) => open(draftFromFrame(frame))}
      onActivate={(frame) => setAsking({ kind: 'activate', frame })}
      onRetire={(frame) => setAsking({ kind: 'retire', frame })}
      onDelete={(frame) => setAsking({ kind: 'delete', frame })}
      dialog={
        <>
          <ExamFrameDialog
            open={draft !== null}
            onOpenChange={(next) => !pending && !next && setDraft(null)}
            draft={draft ?? emptyExamFrameDraft('')}
            onDraftChange={setDraft}
            formats={formats}
            problems={problems}
            pending={pending}
            onSubmit={save}
          />
          <ExamFrameConfirm
            asking={asking === null ? null : { kind: asking.kind, name: nameOf(asking.frame), replaces: replaced === undefined ? null : nameOf(replaced) }}
            pending={pending}
            onClose={() => setAsking(null)}
            onConfirm={confirm}
          />
        </>
      }
    />
  )
}
