import { useMemo, useState } from 'react'

import { applyGroupTemplates, createExam, NewExamDialog, useNewExamFlow } from '@/features/exam-authoring'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useT } from '@/shared/hooks/use-t'

import { examCodeFrom } from '../domain/exam-code'
import { listMyExams } from '../data/my-content-rpc'
import { TeachExamsView } from '../ui/teach-exams-view'

export function TeachExamsScreen({ onCreated }: { onCreated: (examId: string) => void }) {
  const t = useT()
  const { state, reload } = useServerRead(listMyExams, 'my exams')
  const flow = useNewExamFlow()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const exams = useMemo(() => (state.status === 'ready' ? state.value : []), [state])

  const create = () => {
    const client = getSupabaseClient()
    if (client === null || flow.frame === undefined || flow.kind === null || !flow.ready) return
    setPending(true)
    setError(null)
    const code = examCodeFrom(flow.title, new Set(exams.map((exam) => exam.code)))
    createExam(client, { title: flow.title, code, blueprintId: flow.frame.blueprintId, audioMode: flow.audioMode, personal: true, kind: flow.kind })
      .then(async (examId) => {
        try {
          await applyGroupTemplates(client, examId)
        } catch (failure) {
          reload()
          throw failure
        }
        setOpen(false)
        onCreated(examId)
      })
      .catch(() => setError(t('class.newExam.failed')))
      .finally(() => setPending(false))
  }

  const frame = flow.frame
  return (
    <TeachExamsView
      status={state.status}
      onRetry={reload}
      exams={exams}
      onCreate={() => setOpen(true)}
      dialog={
        <NewExamDialog
          open={open}
          onOpenChange={setOpen}
          status={flow.frames.status}
          levels={flow.levels}
          level={flow.level}
          onLevelChange={flow.setLevel}
          skills={flow.skills}
          skill={flow.skill}
          onSkillChange={flow.setSkill}
          editions={flow.editions}
          edition={flow.edition}
          onEditionChange={flow.setEdition}
          frame={frame === undefined ? null : { questions: frame.questionCount, minutes: Math.ceil(frame.durationSeconds / 60), points: frame.maxScore }}
          title={flow.title}
          onTitleChange={flow.setTitle}
          kind={flow.kind}
          onKindChange={flow.setKind}
          ready={flow.ready}
          pending={pending}
          error={error}
          onCreate={create}
        />
      }
    />
  )
}
