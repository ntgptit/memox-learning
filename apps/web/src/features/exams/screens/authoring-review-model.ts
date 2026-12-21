import type { AuthoringGroup, ReviewGroup } from '@/features/exam-authoring'

import type { ExamGroup, RightAnswer } from '../domain/exam-model'

export interface ReviewAnswer {
  right: RightAnswer | null
  explanation: string
}

export function examGroupsOf(reviewed: readonly ReviewGroup[]): { groups: ExamGroup[]; answers: Map<string, ReviewAnswer> } {
  const answers = new Map<string, ReviewAnswer>()
  const groups = reviewed.map<ExamGroup>((group) => ({
    ref: group.ref,
    skill: group.skill === 'listening' ? 'listening' : 'reading',
    kind: group.kind,
    body: group.body,
    media: group.media === null ? null : { id: group.media.id, kind: group.media.kind },
    audioStartMs: null,
    instruction: group.instruction,
    example: group.example,
    format: group.format === null ? null : { code: '', optionStyle: group.format.optionStyle, promptMode: group.format.promptMode, optionKind: group.format.optionStyle === 'image' ? 'image' : 'text' },
    questions: group.questions.map((question) => {
      answers.set(question.ref, { right: question.correct, explanation: question.explanation })
      return {
        ref: question.ref,
        number: question.number,
        type: question.type,
        prompt: question.prompt,
        points: question.points,
        media: question.media === null ? null : { id: question.media.id, kind: question.media.kind },
        options: question.options.map((option) => ({ position: option.position, body: option.body, media: option.media === null ? null : { id: option.media.id, kind: option.media.kind } })),
        stemBoxes: question.stemBoxes,
        optionColumns: question.optionColumns,
      }
    }),
  }))
  return { groups, answers }
}

export function previewGroupOf(group: Omit<AuthoringGroup, 'template' | 'templateGroupId'>, skill: 'listening' | 'reading'): { group: ExamGroup; answers: Map<string, ReviewAnswer> } {
  const answers = new Map<string, ReviewAnswer>()
  const kind: ExamGroup['kind'] = skill === 'listening' && group.media !== null ? 'audio' : group.body.trim() !== '' ? 'passage' : 'none'
  return {
    answers,
    group: {
      ref: group.id,
      skill,
      kind,
      body: group.body,
      media: group.media === null ? null : { id: group.media.id, kind: group.media.kind },
      audioStartMs: group.audioStartMs,
      instruction: group.instruction,
      example: group.example,
      format: null,
      questions: group.questions.map((question) => {
        answers.set(question.id, { right: question.type === 'mcq' ? question.correct : question.accepted, explanation: question.explanation })
        return {
          ref: question.id,
          number: question.number,
          type: question.type,
          prompt: question.prompt,
          points: question.points,
          media: question.media === null ? null : { id: question.media.id, kind: question.media.kind },
          options: question.options.map((option, index) => ({ position: index + 1, body: option.body, media: option.media === null ? null : { id: option.media.id, kind: option.media.kind } })),
          stemBoxes: question.stemBoxes,
          optionColumns: group.optionColumns,
        }
      }),
    },
  }
}

export function startIndexOf(numbers: readonly number[], startAt: number | undefined): number {
  if (startAt === undefined) return 0
  const index = numbers.indexOf(startAt)
  return index === -1 ? 0 : index
}
