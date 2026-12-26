const STEP_MARKS = '①②③④⑤⑥⑦⑧⑨⑩'
const BULLET = /^[–-]\s*/

export interface RecipeStep {
  number?: number
  lines: string[]
  bullets: string[]
  translation: string[]
}

function stepNumber(line: string): number | undefined {
  const index = STEP_MARKS.indexOf(line.trimStart().charAt(0))
  return index < 0 ? undefined : index + 1
}

function stripMark(line: string): string {
  return line.trimStart().slice(1).trimStart()
}

function splitLines(text: string | undefined): string[] {
  return (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
}

export function recipeSteps(body: string, translation?: string): RecipeStep[] {
  const steps: RecipeStep[] = []
  for (const line of splitLines(body)) {
    const number = stepNumber(line)
    const current = steps.at(-1)
    if (number !== undefined) steps.push({ number, lines: [stripMark(line)], bullets: [], translation: [] })
    else if (BULLET.test(line) && current) current.bullets.push(line.replace(BULLET, ''))
    else if (current && current.bullets.length === 0 && current.number === undefined) current.lines.push(line)
    else steps.push({ lines: [line], bullets: [], translation: [] })
  }
  let last: RecipeStep | undefined
  for (const line of splitLines(translation)) {
    const number = stepNumber(line)
    const target = number === undefined ? (last ?? steps.find((step) => step.number === undefined) ?? steps[0]) : steps.find((step) => step.number === number)
    if (!target) continue
    target.translation.push(number === undefined ? line : stripMark(line))
    if (number !== undefined) last = target
  }
  return steps
}

const ANSWER = /^(정답은\s*)(\S+)(.*)$/
const SOURCE = /^TOPIK\s/
const CORRECT_OPTION = /^([❶❷❸❹])\s*(.*)$/
const ANSWER_TAIL = /^(.*?)(?:\s+)?(정답)$/

export interface ExplanationLine {
  kind: 'answer' | 'correct-option' | 'source' | 'text'
  text: string
  lead?: string
  rest?: string
  badge?: string
  tail?: string
}

export function explanationLines(body: string): ExplanationLine[] {
  return splitLines(body).map((line) => {
    if (SOURCE.test(line)) return { kind: 'source', text: line }
    const answer = ANSWER.exec(line)
    if (answer) return { kind: 'answer', lead: answer[1], text: answer[2] ?? '', rest: answer[3] }
    const correctOption = CORRECT_OPTION.exec(line)
    if (correctOption) {
      const badge = correctOption[1] ?? ''
      const rest = (correctOption[2] ?? '').trim()
      const tailMatch = ANSWER_TAIL.exec(rest)
      if (tailMatch) {
        return {
          kind: 'correct-option',
          badge,
          text: (tailMatch[1] ?? '').trim(),
          tail: tailMatch[2] ?? '정답',
        }
      }
      return { kind: 'correct-option', badge, text: rest }
    }
    return { kind: 'text', text: line }
  })
}
