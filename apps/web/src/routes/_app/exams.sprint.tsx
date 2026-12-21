import { createFileRoute } from '@tanstack/react-router'

import { ExamSprintScreen } from '@/features/exams/screens/exam-sprint-screen'

interface SprintSearch {
  skill?: 'listening' | 'reading'
  focus?: string
  versionId?: string
  questionRef?: string
  refs?: string
  examId?: string
  title?: string
}

function readParam(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

export const Route = createFileRoute('/_app/exams/sprint')({
  staticData: { nav: 'exams', title: 'exam.sprint.title' },
  validateSearch: (search: Record<string, unknown>): SprintSearch => ({
    skill: search.skill === 'listening' || search.skill === 'reading' ? search.skill : undefined,
    focus: readParam(search.focus),
    versionId: readParam(search.versionId),
    questionRef: readParam(search.questionRef),
    refs: readParam(search.refs),
    examId: readParam(search.examId),
    title: readParam(search.title),
  }),
  component: ExamSprintPage,
})

function ExamSprintPage() {
  const { skill, focus, versionId, questionRef, refs, examId, title } = Route.useSearch()
  return (
    <ExamSprintScreen
      initialSkill={skill ?? null}
      focusInstruction={focus ?? null}
      versionId={versionId ?? null}
      questionRef={questionRef ?? null}
      refs={refs ?? null}
      examId={examId ?? null}
      title={title ?? null}
    />
  )
}
