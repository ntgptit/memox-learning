import { useCallback, useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useResetOnOpen } from '@/shared/hooks/use-reset-on-open'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'

import { createClassAssignment } from '../data/assignment-rpc'
import { ClassError } from '../data/class-rpc'
import { DUE_TIMES, formError, initialForm, MAX_ATTEMPTS_LIMIT, settingsOf, upcomingDays, withMode, type AssignForm } from '../domain/assignment-form'
import { AssignExamSheet } from '../ui/assign-exam-sheet'
import type { AssignableExam } from '../ui/assign-exam-types'

const ATTEMPT_CHOICES = [1, 2, 3, 5, MAX_ATTEMPTS_LIMIT]

export interface AssignExamFlowProps {
  classId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  readExams: () => Promise<AssignableExam[]>
  members: readonly { userId: string; name: string }[]
  onGiven: () => void
}

export function AssignExamFlow({ classId, open, onOpenChange, readExams, members, onGiven }: AssignExamFlowProps) {
  const t = useT()
  const toast = useToast()
  const read = useCallback(() => readExams(), [readExams])
  const exams = useServerRead(read, 'the assignable exams', open)
  const [step, setStep] = useState<1 | 2>(1)
  const [versionId, setVersionId] = useState<string | null>(null)
  const [form, setForm] = useState<AssignForm>(initialForm('practice'))
  const [targets, setTargets] = useState<ReadonlySet<string> | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [today] = useState(() => new Date())

  useResetOnOpen(open, () => {
    setStep(1)
    setVersionId(null)
    setForm(initialForm('practice'))
    setTargets(null)
    setError(null)
  })

  const list = exams.state.status === 'ready' ? exams.state.value : []
  const choose = (next: string) => {
    setVersionId(next)
    const exam = list.find((item) => item.versionId === next)
    if (exam !== undefined) setForm((current) => withMode(current, exam.mode))
  }

  const give = () => {
    const client = getSupabaseClient()
    if (client === null || versionId === null || pending) return
    const problem = formError(form, new Date())
    if (problem !== null) return setError(t(problem === 'due-past' ? 'class.assign.duePast' : 'class.assign.dueBeforeOpen'))
    setError(null)
    setPending(true)
    createClassAssignment(client, classId, versionId, form.mode, { ...settingsOf(form), ...(targets === null ? {} : { targets: [...targets] }) })
      .then(() => {
        toast.add({ title: t('class.assign.done'), type: 'success' })
        onOpenChange(false)
        onGiven()
      })
      .catch((failure: unknown) => setError(t(failure instanceof ClassError && failure.kind !== 'unknown' ? 'class.assign.refused' : 'class.save.failed')))
      .finally(() => setPending(false))
  }

  return (
    <AssignExamSheet
      open={open}
      onOpenChange={onOpenChange}
      step={step}
      onStepChange={setStep}
      exams={{ status: exams.state.status, list, onRetry: exams.reload }}
      versionId={versionId}
      onVersionChange={choose}
      form={form}
      onFormChange={(next) => {
        setForm(next)
        setError(null)
      }}
      days={upcomingDays(today)}
      times={DUE_TIMES}
      attemptChoices={ATTEMPT_CHOICES}
      members={members}
      targets={targets}
      onTargetsChange={setTargets}
      error={error}
      pending={pending}
      onGive={give}
    />
  )
}
