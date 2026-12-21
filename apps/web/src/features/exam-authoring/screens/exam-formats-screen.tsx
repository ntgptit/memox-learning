import { useState } from 'react'

import { usePermission } from '@/features/auth'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import type { MessageId } from '@/l10n/messages'
import { errorCode } from '@/shared/errors/error-code'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { saveExamFormat, saveExamType } from '../data/exam-catalogue-admin'
import {
  checkExamFormatDraft,
  checkExamTypeDraft,
  draftFromFormat,
  draftFromType,
  emptyExamFormatDraft,
  emptyExamTypeDraft,
  type ExamCatalogue,
  type ExamFormatDraft,
  type ExamFormatProblem,
  type ExamTypeDraft,
  type ExamTypeProblem,
} from '../domain/exam-catalogue'
import { useExamCatalogue } from '../hooks/use-exam-catalogue'
import { ExamFormatDialog } from '../ui/exam-format-dialog'
import { ExamFormatsView } from '../ui/exam-formats-view'
import { ExamTypeDialog } from '../ui/exam-type-dialog'

const log = createLogger('admin-exam-formats')

const EMPTY: ExamCatalogue = { types: [], formats: [] }

const FAILURES: Readonly<Record<string, MessageId>> = {
  '23505': 'admin.exams.catalogue.failed.duplicate',
  '23514': 'admin.exams.catalogue.failed.fixed',
  '23503': 'admin.exams.catalogue.failed.invalid',
  '22023': 'admin.exams.catalogue.failed.invalid',
  '42501': 'admin.exams.catalogue.failed.forbidden',
}

export function ExamFormatsScreen() {
  const t = useT()
  const toast = useToast()
  const online = useOnlineStatus()
  const canEdit = usePermission('exams.catalogue.manage')
  const { state, reload } = useExamCatalogue()
  const catalogue = state.status === 'ready' ? state.value : EMPTY
  const [typeDraft, setTypeDraft] = useState<ExamTypeDraft | null>(null)
  const [typeProblems, setTypeProblems] = useState<readonly ExamTypeProblem[]>([])
  const [formatDraft, setFormatDraft] = useState<ExamFormatDraft | null>(null)
  const [formatProblems, setFormatProblems] = useState<readonly ExamFormatProblem[]>([])
  const [pending, setPending] = useState(false)

  const run = (write: () => Promise<string>, close: () => void) => {
    setPending(true)
    write()
      .then(() => {
        toast.add({ title: t('admin.exams.catalogue.saved'), type: 'success' })
        close()
        reload()
      })
      .catch((error: unknown) => {
        log.warn('saving an exam type or format failed', error)
        toast.add({ title: t(FAILURES[errorCode(error) ?? ''] ?? 'admin.exams.catalogue.saveFailed'), type: 'error', priority: 'high' })
      })
      .finally(() => setPending(false))
  }

  const saveType = () => {
    if (typeDraft === null) return
    const checked = checkExamTypeDraft(typeDraft)
    if (!checked.ok) return setTypeProblems(checked.problems)
    const client = getSupabaseClient()
    if (client === null) return
    setTypeProblems([])
    run(() => saveExamType(client, checked.input), () => setTypeDraft(null))
  }

  const saveFormat = () => {
    if (formatDraft === null) return
    const checked = checkExamFormatDraft(formatDraft, catalogue.types)
    if (!checked.ok) return setFormatProblems(checked.problems)
    const client = getSupabaseClient()
    if (client === null) return
    setFormatProblems([])
    run(() => saveExamFormat(client, checked.input), () => setFormatDraft(null))
  }

  const openType = (draft: ExamTypeDraft) => {
    setTypeProblems([])
    setTypeDraft(draft)
  }
  const openFormat = (draft: ExamFormatDraft) => {
    setFormatProblems([])
    setFormatDraft(draft)
  }
  const nextSort = catalogue.types.reduce((most, type) => Math.max(most, type.sortOrder), 0) + 1

  return (
    <ExamFormatsView
      status={state.status === 'error' ? (online ? 'error' : 'offline') : state.status}
      catalogue={catalogue}
      canEdit={canEdit}
      onRetry={reload}
      onAddType={() => openType(emptyExamTypeDraft(nextSort))}
      onEditType={(type) => openType(draftFromType(type))}
      onAddFormat={(type) => openFormat(emptyExamFormatDraft(type.id))}
      onEditFormat={(format) => openFormat(draftFromFormat(format))}
      dialog={
        <>
          <ExamTypeDialog
            open={typeDraft !== null}
            onOpenChange={(next) => !pending && !next && setTypeDraft(null)}
            draft={typeDraft ?? emptyExamTypeDraft(nextSort)}
            onDraftChange={setTypeDraft}
            problems={typeProblems}
            pending={pending}
            onSubmit={saveType}
          />
          <ExamFormatDialog
            open={formatDraft !== null}
            onOpenChange={(next) => !pending && !next && setFormatDraft(null)}
            draft={formatDraft ?? emptyExamFormatDraft('')}
            onDraftChange={setFormatDraft}
            types={catalogue.types}
            problems={formatProblems}
            pending={pending}
            onSubmit={saveFormat}
          />
        </>
      }
    />
  )
}
