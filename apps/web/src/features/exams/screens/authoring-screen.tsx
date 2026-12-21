import { useMemo, useState } from 'react'

import { listCuratedDecks } from '@/features/content'
import {
  audioChanges,
  changesOf,
  emptySlots,
  isTemplateGroup,
  saveGroup,
  saveQuestion,
  updateExam,
  useAudioMatch,
  useExamAuthoring,
  useImageMatch,
  useExamEditor,
  useGroupFlow,
  type ExamAuthoring,
  type ExamDetail,
  type ExamEditor,
  type FlowDrafts,
  type FlowStep,
  type TemplateGroup,
} from '@/features/exam-authoring'
import { useBatchMediaUpload } from '@/features/media'
import type { SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useServerRead } from '@/infrastructure/supabase/use-server-read'
import { useOnlineStatus } from '@/shared/hooks/use-online-status'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { useReviewTarget } from '../hooks/use-review-target'
import { useMediaUrls } from '../hooks/use-media-urls'
import type { ExamLink } from '../hooks/use-exam-routes'
import { AuthoringStatusView, AuthoringView } from '../ui/authoring-view'
import { GroupFlowDialog } from '../ui/authoring-group-flow'
import { MediaMatchDialog } from '../ui/authoring-media-match'
import { VocabularyDialog } from '../ui/authoring-vocabulary-dialog'
import { useCheckLines } from '../ui/use-check-lines'

import { previewGroupOf } from './authoring-review-model'
import { flowWriteOf } from './group-flow-write'
import { audioWrites, imageWrites, type MediaWrite } from './media-match-writes'

const log = createLogger('admin-group-flow')

export interface AuthoringScreenProps {
  examId: string
  onDeleted: () => void
  onBack: () => void
  writeFirst?: boolean
  back?: { link: ExamLink; label: 'nav.myExams' | 'admin.exams.title' }
}

async function readVocabularyDecks(client: SupabaseClient) {
  const decks = await listCuratedDecks(client)
  return decks.filter((deck) => deck.status === 'published' && deck.parentId === null).map((deck) => ({ id: deck.id, name: deck.firstName, cardCount: deck.cardCount }))
}

function WordListDialog({ editor }: { editor: ExamEditor }) {
  const { state } = useServerRead(readVocabularyDecks, 'the curated decks', editor.linking)
  return <VocabularyDialog open={editor.linking} decks={state} current={editor.detail.vocabularyDeckId} busy={editor.busy} onClose={editor.closeLinking} onSave={editor.submitVocabulary} />
}

function GroupFlowHost({ editor, group, mediaUrls }: { editor: ExamEditor; group: TemplateGroup; mediaUrls: Readonly<Record<string, string>> }) {
  const t = useT()
  const toast = useToast()
  const save = async (step: FlowStep, drafts: FlowDrafts): Promise<boolean> => {
    const client = getSupabaseClient()
    if (client === null) return false
    const write = flowWriteOf(group, step, drafts)
    try {
      if (write.kind === 'group') await saveGroup(client, editor.exam.id, write.groupId, write.draft)
      else await saveQuestion(client, editor.exam.id, write.groupId, write.questionId, write.draft)
    } catch (error) {
      log.warn('saving a step of a group failed', error)
      toast.add({ title: t('admin.exams.flow.saveFailed'), type: 'error', priority: 'high' })
      return false
    }
    editor.onChanged()
    return true
  }
  const flow = useGroupFlow(group, save, editor.closeFlow, editor.exam.audioMode)
  return <GroupFlowDialog flow={flow} skill={editor.frame.skill} space={editor.mediaSpace} mediaUrls={mediaUrls} onExit={editor.closeFlow} />
}

async function runMediaWrite(client: SupabaseClient, examId: string, write: MediaWrite): Promise<void> {
  if (write.kind === 'exam') await updateExam(client, examId, write.patch)
  else if (write.kind === 'group') await saveGroup(client, examId, write.groupId, write.draft)
  else await saveQuestion(client, examId, write.groupId, write.questionId, write.draft)
}

function MediaMatchHost({ editor }: { editor: ExamEditor }) {
  const t = useT()
  const toast = useToast()
  const { authoring } = editor
  const listening = authoring.frame.skill === 'listening'
  const images = useImageMatch(authoring.groups)
  const audio = useAudioMatch(authoring)
  const imageUpload = useBatchMediaUpload(editor.mediaSpace, 'image', images.add)
  const audioUpload = useBatchMediaUpload(editor.mediaSpace, 'audio', (uploaded) => audio.add(uploaded.map((one) => one.ref)))
  const [busy, setBusy] = useState(false)
  const writes = [...(listening ? audioWrites(authoring, audio) : []), ...imageWrites(authoring, images.slots, images.matching, images.files.map((one) => one.ref))]
  const audioReplaces = listening && audio.mode !== 'single' ? audioChanges(audio.slots, audio.matching).filter((change) => change.replaces).length : 0
  const replaces = changesOf(images.slots, images.matching).filter((change) => change.replaces).length + audioReplaces
  const imageSummary = { matched: Object.keys(images.matching.bySlot).length, empty: emptySlots(images.slots, images.matching).length, unmatched: images.matching.unmatched.length }
  const apply = async () => {
    const client = getSupabaseClient()
    if (client === null) return
    setBusy(true)
    let done = 0
    try {
      for (const write of writes) {
        await runMediaWrite(client, authoring.exam.id, write)
        done += 1
      }
      toast.add({ title: t('admin.exams.media.applied', { count: done }), type: 'success' })
      editor.closeMatching()
    } catch (error) {
      log.warn('applying the media of an exam failed', { done, error })
      toast.add({ title: t('admin.exams.media.applyFailed', { count: done }), type: 'error', priority: 'high' })
    } finally {
      setBusy(false)
      editor.onChanged()
    }
  }
  return (
    <MediaMatchDialog
      skill={authoring.frame.skill}
      space={editor.mediaSpace}
      images={{ slots: images.slots, files: images.files.map((one) => one.ref), previews: images.files.map((one) => one.preview), matching: images.matching, summary: imageSummary, onAssign: images.assign, progress: imageUpload.progress, failure: imageUpload.failure, onPick: (files) => void imageUpload.upload(files), onRemove: images.remove }}
      audio={
        listening
          ? {
              mode: audio.mode,
              modeChanged: audio.modeChanged,
              onModeChange: audio.setMode,
              singleFile: audio.singleFile,
              onSingleFile: audio.setSingleFile,
              slots: audio.slots,
              files: audio.files,
              matching: audio.matching,
              onAssign: audio.assign,
              startOf: audio.startOf,
              onStart: audio.setStart,
              invalidStarts: audio.invalidStarts,
              progress: audioUpload.progress,
              failure: audioUpload.failure,
              onPick: (files) => void audioUpload.upload(files),
              onRemove: audio.remove,
            }
          : null
      }
      pending={writes.length}
      replaces={replaces}
      busy={busy}
      onApply={() => void apply()}
      onClose={editor.closeMatching}
    />
  )
}

function AuthoringEditor({ authoring, detail, reload, onDeleted, onBack, writeFirst }: { authoring: ExamAuthoring; detail: ExamDetail; reload: () => void } & Omit<AuthoringScreenProps, 'examId' | 'back'>) {
  const editor = useExamEditor({ authoring, detail, writeFirst: writeFirst ?? false, onChanged: reload, onDeleted, onBack })
  const initialGroupId = useReviewTarget(editor)
  const checks = useCheckLines(detail.check.issues)
  const previews = useMemo(() => new Map(authoring.groups.map((group) => [group.id, previewGroupOf(group, authoring.frame.skill)])), [authoring])
  const groups = useMemo(() => {
    const audio = authoring.exam.audioMode === 'single' ? authoring.exam.audioMedia : null
    return [...previews.values()].map(({ group }) => audio && group.skill === 'listening' ? { ...group, media: audio } : group)
  }, [previews, authoring.exam])
  const mediaUrls = useMediaUrls(groups.length === 0 ? null : groups, { trial: true })
  const { routes } = editor
  const examId = authoring.exam.id
  return (
    <AuthoringView
      editor={editor}
      previews={previews}
      checks={checks}
      initialGroupId={initialGroupId}
      issues={detail.check.issues}
      links={{ back: routes.exams, review: routes.review(examId), trials: routes.trials(examId), report: routes.report === null || !editor.permits.viewReport ? null : routes.report(examId) }}
      mediaUrls={mediaUrls}
      writesFlow={!editor.ownSpace}
      matchesMedia={!editor.ownSpace}
      extraDialogs={
        <>
          {editor.linksVocabulary ? <WordListDialog editor={editor} /> : null}
          {!editor.ownSpace && editor.matchingImages ? <MediaMatchHost editor={editor} /> : null}
          {!editor.ownSpace && editor.flowGroup !== undefined && isTemplateGroup(editor.flowGroup) ? <GroupFlowHost key={editor.flowGroup.id} editor={editor} group={editor.flowGroup} mediaUrls={mediaUrls} /> : null}
        </>
      }
    />
  )
}

export function AuthoringScreen({ examId, onDeleted, onBack, writeFirst, back = { link: { to: '/teach/exams' }, label: 'nav.myExams' } }: AuthoringScreenProps) {
  const t = useT()
  const online = useOnlineStatus()
  const { state, reload } = useExamAuthoring(examId)
  if (typeof state === 'string') return <AuthoringStatusView status={state} online={online} onRetry={reload} back={back.link} backLabel={t(back.label)} />
  return <AuthoringEditor authoring={state.authoring} detail={state.detail} reload={reload} onDeleted={onDeleted} onBack={onBack} writeFirst={writeFirst} />
}
