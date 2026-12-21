import type { SupabaseClient } from '@supabase/supabase-js'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'

import { getSupabaseClient } from '@/infrastructure/supabase/client'
import { useT } from '@/shared/hooks/use-t'
import { useToast } from '@/shared/hooks/use-toast'
import { createLogger } from '@/shared/logging/logger'

import { listSources, listTags, type ContentSource, type ContentTag } from '@/features/content'
import { addBlankQuestions, deleteGroup, deleteQuestion, moveGroup, publishWithMedia, saveGroup, saveGroupAt, saveQuestion, setAnswers, updateExam } from '../data/exam-authoring'
import { softDeleteExams } from '../data/exam-trash-admin'
import { deleteExam, reopenExam, setExamVocabulary, unpublishExam, type ExamDetail } from '../data/exam-builder-admin'
import { errorCode } from '@/shared/errors/error-code'
import { audioSlotsOf } from '../domain/audio-match'
import {
  blankGroup,
  DEFAULT_OPTION_KIND,
  blankQuestion,
  pointsOfNumber,
  groupDraftOf,
  mediaToPublish,
  nextQuestionPoints,
  questionDraftOf,
  type AuthoringGroup,
  type AuthoringQuestion,
  type ExamAuthoring,
  type GroupDraft,
  type QuestionDraft,
} from '../domain/exam-authoring'
import { issueLines } from '../domain/exam-builder'
import { firstGroupToWrite } from '../domain/group-flow'
import { imageSlotsOf } from '../domain/image-match'
import type { ExamInfo } from '../ui/new-exam-dialog'
import { refOf } from '../domain/exam-text'
import { useBuilderSite } from './use-builder-site'
import { useServerList } from '@/infrastructure/supabase/use-server-list'

const log = createLogger('admin-exam')

const noSources = (): Promise<ContentSource[]> => Promise.resolve([])
const noTags = (): Promise<ContentTag[]> => Promise.resolve([])
const liveSources = async (client: SupabaseClient) => (await listSources(client)).filter((source) => !source.archived)
const liveTags = async (client: SupabaseClient) => (await listTags(client)).filter((tag) => !tag.archived)

type GroupEditing = { id: string | null; draft: GroupDraft; title: string; position: number | null; templateInstruction?: string | null }
type QuestionEditing = { group: AuthoringGroup; id: string | null; number: number; draft: QuestionDraft; title: string }
type Confirming = 'publish' | 'unpublish' | 'delete' | { group: AuthoringGroup } | { question: AuthoringQuestion } | null

export interface UseExamEditorInput {
  authoring: ExamAuthoring
  detail: ExamDetail
  writeFirst: boolean
  onChanged: () => void
  onDeleted: () => void
  onBack: () => void
}

async function trashExam(client: SupabaseClient, examId: string): Promise<void> {
  if ((await softDeleteExams(client, [examId])) === 0) throw new Error('the exam was not deleted: it is live or already deleted')
}

export function useExamEditor({ authoring, detail, writeFirst, onChanged, onDeleted, onBack }: UseExamEditorInput) {
  const t = useT()
  const toast = useToast()
  const navigate = useNavigate()
  const { routes, permits, linksVocabulary, ownSpace, mediaSpace } = useBuilderSite()
  const { exam, frame, groups } = authoring
  const { report } = routes
  const personal = exam.personal
  const sources = useServerList(personal ? noSources : liveSources)
  const tags = useServerList(personal ? noTags : liveTags)
  const [busy, setBusy] = useState(false)
  const [editingInfo, setEditingInfo] = useState(false)
  const [linking, setLinking] = useState(false)
  const [pastingKey, setPastingKey] = useState(false)
  const [editingGroup, setEditingGroup] = useState<GroupEditing | null>(null)
  const [editingQuestion, setEditingQuestion] = useState<QuestionEditing | null>(null)
  const [confirming, setConfirming] = useState<Confirming>(null)
  const [flowGroupId, setFlowGroupId] = useState<string | null>(() => (writeFirst ? firstGroupToWrite(authoring.groups) : null))
  const flowGroup = groups.find((group) => group.id === flowGroupId)
  const [matchingImages, setMatchingImages] = useState(false)

  const draft = detail.status === 'draft'
  const live = detail.versions.find((version) => version.unpublishedAt === null)
  const next = Math.max(0, ...detail.versions.map((version) => version.version)) + 1
  const done = groups.reduce((sum, group) => sum + group.questions.length, 0)
  const toPublish = new Set(mediaToPublish(authoring))
  const lines = issueLines(detail.check.issues.filter((issue) => !(issue.code === 'media_not_published' && toPublish.has(issue.mediaId))))

  const run = (action: (client: SupabaseClient) => Promise<unknown>, doneText: string, after: () => void = onChanged) => {
    const client = getSupabaseClient()
    if (client === null) return
    setBusy(true)
    action(client)
      .then(
        () => {
          toast.add({ title: doneText, type: 'success' })
          after()
        },
        (error: unknown) => {
          log.warn('an exam action failed', error)
          const code = errorCode(error)
          const title =
            code === '42501' ? t('admin.decks.failed.forbidden') : code === '23505' ? t('admin.exams.exam.duplicateCode') : code === '23514' ? t('admin.exams.builder.failed.rule') : t('admin.content.failed')
          toast.add({ title, type: 'error', priority: 'high' })
          onChanged()
        },
      )
      .finally(() => setBusy(false))
  }
  const closeAnd = (close: () => void) => () => {
    close()
    onChanged()
  }

  const addGroup = () => setEditingGroup({ id: null, draft: blankGroup(DEFAULT_OPTION_KIND), title: t('admin.exams.author.group.new'), position: null })
  const insertGroup = (next: AuthoringGroup, where: 'before' | 'after') =>
    setEditingGroup({
      id: null,
      draft: blankGroup(DEFAULT_OPTION_KIND),
      title: t(where === 'before' ? 'admin.exams.author.group.newBefore' : 'admin.exams.author.group.newAfter', { group: refOf(t, next) }),
      position: where === 'before' ? next.position : next.position + 1,
    })
  const newQuestion = (group: AuthoringGroup, number: number, points: number): QuestionEditing => ({
    group, id: null, number, draft: blankQuestion(group, points), title: t('admin.exams.author.question.new', { number }),
  })
  const editQuestion = (group: AuthoringGroup, question: AuthoringQuestion): QuestionEditing => ({
    group, id: question.id, number: question.number, draft: questionDraftOf(question), title: t('admin.exams.author.question.edit', { number: question.number }),
  })
  const addQuestion = (group: AuthoringGroup) => setEditingQuestion(newQuestion(group, group.firstNumber + group.questions.length, nextQuestionPoints(authoring, group.id)))
  const followingOf = (editing: QuestionEditing): AuthoringQuestion | undefined => {
    if (editing.id === null) return undefined
    const index = editing.group.questions.findIndex((question) => question.id === editing.id)
    return editing.group.questions[index + 1]
  }
  const nextOf = (editing: QuestionEditing): QuestionEditing => {
    const following = followingOf(editing)
    if (following !== undefined) return editQuestion(editing.group, following)
    return newQuestion(editing.group, editing.number + 1, pointsOfNumber(frame, editing.number + 1))
  }

  const onAudioChange = (media: { id: string } | null) => run((client) => updateExam(client, exam.id, { title: exam.title, code: exam.code, audioMode: 'single', audioMediaId: media?.id ?? null }), t('admin.content.saved'))
  const onEditGroup = (group: AuthoringGroup) => setEditingGroup({ id: group.id, draft: groupDraftOf(group), title: t('admin.exams.author.group.editOf', { group: refOf(t, group) }), position: null, templateInstruction: group.template?.instruction ?? null })
  const onEditQuestion = (group: AuthoringGroup, question: AuthoringQuestion) => setEditingQuestion(editQuestion(group, question))
  const onMoveGroup = (group: AuthoringGroup, delta: -1 | 1) => run((client) => moveGroup(client, exam.id, group.id, delta), t('admin.exams.builder.moved'))
  const onAddBlanks = (group: AuthoringGroup, count: number) => run((client) => addBlankQuestions(client, exam.id, group.id, count), t('admin.exams.author.mismatch.filled', { count }))
  const submitGroup = (value: GroupDraft) => {
    if (editingGroup === null) return
    run(
      (client) => (editingGroup.position === null ? saveGroup(client, exam.id, editingGroup.id, value) : saveGroupAt(client, exam.id, editingGroup.position, value)),
      t('admin.exams.author.group.saved'),
      closeAnd(() => setEditingGroup(null)),
    )
  }
  const submitQuestion = (value: QuestionDraft) => {
    if (editingQuestion === null) return
    run((client) => saveQuestion(client, exam.id, editingQuestion.group.id, editingQuestion.id, value), t('admin.exams.author.question.saved'), closeAnd(() => setEditingQuestion(null)))
  }
  const submitQuestionAndNext = (value: QuestionDraft) => {
    if (editingQuestion === null) return
    run((client) => saveQuestion(client, exam.id, editingQuestion.group.id, editingQuestion.id, value), t('admin.exams.author.question.saved'), closeAnd(() => setEditingQuestion(nextOf(editingQuestion))))
  }
  const deleteEditingQuestion = () => {
    if (editingQuestion === null) return
    const question = editingQuestion.group.questions.find((candidate) => candidate.id === editingQuestion.id)
    if (question !== undefined) setConfirming({ question })
  }
  const submitInfo = ({ kind, ...info }: ExamInfo) => {
    const patch = { ...info, audioMediaId: exam.audioMedia?.id ?? null, ...(kind === exam.kind ? {} : { kind }) }
    return run((client) => updateExam(client, exam.id, patch), t('admin.content.saved'), closeAnd(() => setEditingInfo(false)))
  }
  const submitAnswerKey = (answers: Parameters<typeof setAnswers>[2]) => run((client) => setAnswers(client, exam.id, answers), t('admin.exams.answerKey.applied', { count: answers.length }), closeAnd(() => setPastingKey(false)))
  const submitVocabulary = (deckId: string | null) => run((client) => setExamVocabulary(client, exam.id, deckId), t('admin.content.saved'), closeAnd(() => setLinking(false)))
  const confirmGroup = typeof confirming === 'object' && confirming !== null && 'group' in confirming ? confirming.group : null
  const confirmQuestion = typeof confirming === 'object' && confirming !== null && 'question' in confirming ? confirming.question : null
  const doDeleteGroup = () => confirmGroup !== null && run((client) => deleteGroup(client, exam.id, confirmGroup.id), t('admin.exams.author.group.deleted'))
  const doDeleteQuestion = () =>
    confirmQuestion !== null && run((client) => deleteQuestion(client, exam.id, confirmQuestion.id), t('admin.exams.author.question.deleted'), closeAnd(() => setEditingQuestion(null)))
  const doPublish = () => run((client) => publishWithMedia(client, authoring), t('admin.exams.builder.published', { version: next }))
  const doUnpublish = () => run((client) => unpublishExam(client, exam.id), t('admin.exams.builder.unpublished'))
  const doDelete = () => run((client) => (personal ? deleteExam(client, exam.id) : trashExam(client, exam.id)), t('admin.exams.builder.deleted'), onDeleted)
  const doReopen = () => run((client) => reopenExam(client, exam.id), t('admin.exams.builder.reopened'))
  const hasMediaToMatch = draft && (imageSlotsOf(groups).length > 0 || audioSlotsOf(groups).length > 0)
  const closeConfirm = () => setConfirming(null)
  const closeInfo = () => setEditingInfo(false)
  const closeKey = () => setPastingKey(false)
  const closeLinking = () => setLinking(false)
  const closeGroup = () => setEditingGroup(null)
  const closeQuestion = () => setEditingQuestion(null)
  const closeFlow = () => setFlowGroupId(null)
  const closeMatching = () => setMatchingImages(false)
  const openInfo = () => setEditingInfo(true)
  const openLinking = () => setLinking(true)
  const openKey = () => setPastingKey(true)
  const openMatching = () => setMatchingImages(true)
  const openFlow = (group: AuthoringGroup) => setFlowGroupId(group.id)
  const askPublish = () => setConfirming('publish')
  const askUnpublish = () => setConfirming('unpublish')
  const askDelete = () => setConfirming('delete')
  const askDeleteGroup = (group: AuthoringGroup) => setConfirming({ group })

  return {
    t, navigate, routes, report, authoring, detail, exam, frame, groups, personal, permits, linksVocabulary, ownSpace, mediaSpace,
    sources, tags, busy, draft, live, next, done, lines, flowGroup, editingGroup, editingQuestion, editingInfo, linking, pastingKey, matchingImages,
    confirming, confirmGroup, confirmQuestion, followingOf, addGroup, insertGroup, addQuestion,
    onAudioChange, onEditGroup, onEditQuestion, onMoveGroup, onAddBlanks, submitGroup, submitQuestion, submitQuestionAndNext, deleteEditingQuestion,
    submitInfo, submitAnswerKey, submitVocabulary, doDeleteGroup, doDeleteQuestion, doPublish, doUnpublish, doDelete, doReopen, hasMediaToMatch,
    closeConfirm, closeInfo, closeKey, closeLinking, closeGroup, closeQuestion, closeFlow, closeMatching, openInfo, openLinking, openKey, openMatching,
    openFlow, askPublish, askUnpublish, askDelete, askDeleteGroup, onChanged, onBack,
  }
}

export type ExamEditor = ReturnType<typeof useExamEditor>
