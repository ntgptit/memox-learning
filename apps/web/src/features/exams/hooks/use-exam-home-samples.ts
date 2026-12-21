import type { ExamBackend } from '../data/exam-backend'
import type { Skill } from '../domain/exam-model'
import { useExamRead } from './use-exam-read'

export interface HomeExamSample {
  examId: string
  title: string
  questionCount: number
  skills: readonly Skill[]
  taken: boolean
}

const HOME_SAMPLE_SIZE = 4
const NONE: readonly HomeExamSample[] = []

export async function readExamSamples(backend: Pick<ExamBackend, 'listFormats' | 'listPublished'>): Promise<HomeExamSample[]> {
  const samples: HomeExamSample[] = []
  for (const format of await backend.listFormats()) {
    if (samples.length >= HOME_SAMPLE_SIZE) break
    if (format.examCount === 0) continue
    const published = await backend.listPublished(format.id)
    samples.push(...published.slice(0, HOME_SAMPLE_SIZE - samples.length).map(({ examId, title, questionCount, sections, myAttempts, myOpenAttempts }) => ({ examId, title, questionCount, skills: sections.map((section) => section.skill), taken: myAttempts + myOpenAttempts > 0 })))
  }
  return samples
}

export function useExamHomeSamples(): readonly HomeExamSample[] {
  const { state } = useExamRead(readExamSamples, 'the exams listed on the home page')
  return state.status === 'ready' ? state.value : NONE
}
