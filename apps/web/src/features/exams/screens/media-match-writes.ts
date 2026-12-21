import {
  audioChanges,
  groupDraftOf,
  groupedChanges,
  parseTimestamp,
  questionDraftOf,
  type AudioMatchState,
  type ExamAuthoring,
  type ExamPatch,
  type GroupDraft,
  type ImageSlot,
  type Matching,
  type QuestionDraft,
} from '@/features/exam-authoring'
import type { MediaRef } from '@/features/media'

export type MediaWrite = { kind: 'exam'; patch: ExamPatch } | { kind: 'group'; groupId: string; draft: GroupDraft } | { kind: 'question'; groupId: string; questionId: string; draft: QuestionDraft }

function questionOf(authoring: ExamAuthoring, groupId: string, questionId: string) {
  const group = authoring.groups.find((one) => one.id === groupId)
  const question = group?.questions.find((one) => one.id === questionId)
  return group === undefined || question === undefined ? null : { group, question }
}

export function imageWrites(authoring: ExamAuthoring, slots: readonly ImageSlot[], matching: Matching, files: readonly MediaRef[]): MediaWrite[] {
  return groupedChanges(slots, matching).flatMap((change) => {
    const found = questionOf(authoring, change.groupId, change.questionId)
    if (found === null) return []
    const draft = questionDraftOf(found.question)
    const own = change.own === null ? undefined : files[change.own]
    return [
      {
        kind: 'question' as const,
        groupId: change.groupId,
        questionId: change.questionId,
        draft: {
          ...draft,
          media: own ?? draft.media,
          options: draft.options.map((option, at) => {
            const file = change.options[at + 1]
            return file === undefined ? option : { ...option, media: files[file] ?? option.media }
          }),
        },
      },
    ]
  })
}

type AudioInput = Pick<AudioMatchState, 'mode' | 'modeChanged' | 'singleFile' | 'files' | 'matching' | 'slots' | 'changedStarts' | 'startOf'>

export function audioWrites(authoring: ExamAuthoring, audio: AudioInput): MediaWrite[] {
  const { exam } = authoring
  const writes: MediaWrite[] = []
  const examFile = audio.mode === 'single' ? (audio.singleFile?.id ?? null) : null
  if (audio.modeChanged || (audio.mode === 'single' && examFile !== (exam.audioMedia?.id ?? null))) {
    writes.push({ kind: 'exam', patch: { title: exam.title, code: exam.code, audioMode: audio.mode, audioMediaId: examFile } })
  }
  if (audio.mode === 'single') {
    for (const slot of audio.changedStarts) {
      const group = authoring.groups.find((one) => one.id === slot.groupId)
      if (group !== undefined) writes.push({ kind: 'group', groupId: group.id, draft: { ...groupDraftOf(group), audioStartMs: parseTimestamp(audio.startOf(slot.key)) } })
    }
    return writes
  }
  for (const { slot, file } of audioChanges(audio.slots, audio.matching)) {
    const media = audio.files[file]
    if (media === undefined) continue
    if (slot.questionId === null) {
      const group = authoring.groups.find((one) => one.id === slot.groupId)
      if (group !== undefined) writes.push({ kind: 'group', groupId: group.id, draft: { ...groupDraftOf(group), media } })
      continue
    }
    const found = questionOf(authoring, slot.groupId, slot.questionId)
    if (found !== null) writes.push({ kind: 'question', groupId: slot.groupId, questionId: slot.questionId, draft: { ...questionDraftOf(found.question), media } })
  }
  return writes
}
