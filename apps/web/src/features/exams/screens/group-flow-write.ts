import { groupDraftOf, parseTimestamp, type FlowDrafts, type FlowStep, type GroupDraft, type QuestionDraft, type TemplateGroup } from '@/features/exam-authoring'

export type FlowWrite = { kind: 'group'; groupId: string; draft: GroupDraft } | { kind: 'question'; groupId: string; questionId: string | null; draft: QuestionDraft }

export function flowWriteOf(group: TemplateGroup, step: FlowStep, drafts: FlowDrafts): FlowWrite {
  const saved = groupDraftOf(group)
  if (step.kind === 'audio') {
    return {
      kind: 'group',
      groupId: group.id,
      draft: {
        ...saved,
        transcript: drafts.transcript,
        media: drafts.audioMode === 'single' ? saved.media : drafts.groupMedia,
        audioStartMs: drafts.audioMode === 'single' ? parseTimestamp(drafts.audioStart) : saved.audioStartMs,
      },
    }
  }
  if (step.kind === 'passage') return { kind: 'group', groupId: group.id, draft: { ...saved, body: drafts.passage, media: drafts.groupMedia } }
  const draft = drafts.questions[step.index]
  if (draft === undefined) throw new Error(`the flow has no question at ${step.index}`)
  return { kind: 'question', groupId: group.id, questionId: group.questions[step.index]?.id ?? null, draft }
}
