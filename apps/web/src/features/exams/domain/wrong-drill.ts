import { isAnswerCorrect } from './exam-grading'
import { hasAnswer, questionSteps, type AnswerValue, type ExamGroup, type Mark, type QuestionStep, type ResultQuestion, type RightAnswer } from './exam-model'
import { outcomeOf, percent } from './result-summary'

export type WrongDrillScope = 'wrong' | 'wrong_and_unanswered' | 'bookmarked'

export const WRONG_DRILL_SCOPES: readonly WrongDrillScope[] = ['wrong', 'wrong_and_unanswered', 'bookmarked']

export interface WrongDrillStep {
  step: QuestionStep
  rightAnswer: RightAnswer
  explanation: string
  transcript: string
  previousAnswer: AnswerValue | null
}

export interface DrillAnswer {
  value: AnswerValue
  checked: boolean
  correct: boolean | null
}

export interface WrongDrillSummary {
  total: number
  answered: number
  conquered: number
  remaining: number
  accuracyPercent: number
}

function inScope(question: ResultQuestion, bookmarked: boolean, scope: WrongDrillScope): boolean {
  if (scope === 'bookmarked') return bookmarked
  const outcome = outcomeOf(question)
  if (scope === 'wrong') return outcome === 'wrong'
  return outcome !== 'correct'
}

export function buildWrongDrillSteps(
  groups: readonly ExamGroup[],
  questions: readonly ResultQuestion[],
  marks: readonly Mark[],
  scope: WrongDrillScope,
  transcripts: Readonly<Record<string, string>> = {},
): WrongDrillStep[] {
  const graded = new Map(questions.map((question) => [question.ref, question]))
  const bookmarked = new Set(marks.filter((mark) => mark.bookmarked).map((mark) => mark.ref))
  return questionSteps(groups)
    .flatMap((step) => {
      const question = graded.get(step.question.ref)
      if (question === undefined || !inScope(question, bookmarked.has(question.ref), scope)) return []
      return [{ step, rightAnswer: question.rightAnswer, explanation: question.explanation, transcript: transcripts[step.group.ref] ?? '', previousAnswer: question.answer }]
    })
    .toSorted((a, b) => a.step.question.number - b.step.question.number)
}

export function gradeDrillAnswer(step: WrongDrillStep, value: AnswerValue): boolean {
  return isAnswerCorrect(step.step.question.type, step.rightAnswer, value)
}

export function summarizeWrongDrill(steps: readonly WrongDrillStep[], answers: Readonly<Record<string, DrillAnswer>>): WrongDrillSummary {
  let answered = 0
  let conquered = 0
  for (const step of steps) {
    const answer = answers[step.step.question.ref]
    if (answer === undefined || !answer.checked || !hasAnswer(answer.value)) continue
    answered += 1
    if (answer.correct === true) conquered += 1
  }
  return { total: steps.length, answered, conquered, remaining: steps.length - conquered, accuracyPercent: percent(conquered, answered) }
}
