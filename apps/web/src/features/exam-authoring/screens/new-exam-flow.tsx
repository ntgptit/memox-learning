import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'

import { useBatchMediaUpload, type MediaRef } from '@/features/media'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { errorCode } from '@/shared/errors/error-code'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { applyGroupTemplates, createExam, readAuthoring, saveGroup, updateExam } from '../data/exam-authoring'
import { groupDraftOf, type ExamKind } from '../domain/exam-authoring'
import type { AudioMatch, TemplateGroupInfo } from '../domain/exam-templates'
import { useNewExamFlow } from '../hooks/use-new-exam-flow'
import { NewExamAudio } from '../ui/new-exam-audio'
import { NewExamDialog, NewExamLeaveDialog } from '../ui/new-exam-form'

const log = createLogger('admin-new-exam')

const CODE = /^[a-z0-9]+(-[a-z0-9]+)*$/
function isExamCode(code: string): boolean {
  const value = code.trim().toLowerCase()
  return CODE.test(value) && value.length <= 40
}

async function attachAudio(client: SupabaseClient, examId: string, input: { title: string; code: string; kind: ExamKind; files: readonly MediaRef[]; match: AudioMatch; templates: readonly TemplateGroupInfo[] }) {
  const [only] = input.files
  if (input.files.length === 1 && only !== undefined) {
    await updateExam(client, examId, { title: input.title, code: input.code, audioMode: 'single', audioMediaId: only.id, kind: input.kind })
    return
  }
  const authoring = await readAuthoring(client, examId)
  if (authoring === null) throw new Error('the new exam could not be read')
  for (const group of authoring.groups) {
    const template = input.templates.find((one) => one.id === group.templateGroupId)
    const file = template === undefined ? undefined : input.files[input.match[template.label] ?? -1]
    if (file !== undefined) await saveGroup(client, examId, group.id, { ...groupDraftOf(group), media: file })
  }
}

export function NewExamFlow({ onClose, onCreated }: { onClose: () => void; onCreated: (examId: string, write: boolean) => void }) {
  const t = useT()
  const toast = useToast()
  const flow = useNewExamFlow()
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [leaving, setLeaving] = useState(false)
  const media = useBatchMediaUpload('system', 'audio', (uploaded) => flow.addFiles(uploaded.map((one) => one.ref)))

  const create = (write: boolean) => {
    const client = getSupabaseClient()
    if (client === null || flow.frame === undefined || flow.kind === null || !flow.ready) return
    if (!isExamCode(code)) {
      setCodeError(t('admin.exams.exam.codeInvalid'))
      return
    }
    const input = { title: flow.title, code, kind: flow.kind, files: flow.files, match: flow.match, templates: flow.groups.status === 'ready' ? flow.groups.value : [] }
    setPending(true)
    setError(null)
    createExam(client, { title: flow.title, code, blueprintId: flow.frame.blueprintId, audioMode: flow.audioMode, personal: false, kind: flow.kind })
      .then(async (examId) => {
        try {
          await applyGroupTemplates(client, examId)
        } catch (failure) {
          log.warn('making the groups of a new exam failed', failure)
          toast.add({ title: t('admin.exams.newFlow.groupsFailed'), type: 'error', priority: 'high' })
          onCreated(examId, false)
          return
        }
        try {
          if (input.files.length > 0) await attachAudio(client, examId, input)
        } catch (failure) {
          log.warn('attaching the audio of a new exam failed', failure)
          toast.add({ title: t('admin.exams.newFlow.audioFailed'), type: 'error', priority: 'high' })
        }
        toast.add({ title: t('admin.exams.exam.created'), type: 'success' })
        onCreated(examId, write)
      })
      .catch((failure: unknown) => {
        log.warn('creating an exam failed', failure)
        if (errorCode(failure) === '23505') setCodeError(t('admin.exams.exam.duplicateCode'))
        else setError(t('admin.exams.newFlow.createFailed'))
        setPending(false)
      })
  }

  const close = (open: boolean) => {
    if (open || pending) return
    if (flow.touched || code.trim() !== '') setLeaving(true)
    else onClose()
  }
  const frame = flow.frame
  return (
    <>
      <NewExamDialog
        open
        onOpenChange={close}
        status={flow.status}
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
        ready={flow.ready && code.trim() !== '' && media.progress === null}
        pending={pending}
        error={error}
        onCreate={() => create(true)}
        onCreateEmpty={() => create(false)}
        code={{
          value: code,
          onChange: (next) => {
            setCode(next)
            setCodeError(null)
          },
          error: codeError,
        }}
        audio={
          <NewExamAudio
            files={flow.files}
            labels={flow.labels}
            match={flow.match}
            unmatched={flow.unmatched}
            progress={media.progress}
            failure={media.failure}
            disabled={pending}
            onPick={(files) => void media.upload(files)}
            onRemove={flow.removeFile}
            onMatch={flow.matchGroup}
          />
        }
      />
      <NewExamLeaveDialog open={leaving} onOpenChange={setLeaving} onLeave={onClose} />
    </>
  )
}
