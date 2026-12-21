export interface TextRun {
  text: string
  underline: boolean
}

const MARKUP = /_{3,}|__([^_\n](?:[^\n]*?[^_\n])?)__(?!_)/g

export function parseExamText(source: string): TextRun[] {
  const runs: TextRun[] = []
  const plain = (text: string) => {
    if (text === '') return
    const last = runs.at(-1)
    if (last !== undefined && !last.underline) last.text += text
    else runs.push({ text, underline: false })
  }
  let from = 0
  for (const match of source.matchAll(MARKUP)) {
    const at = match.index
    plain(source.slice(from, at))
    const inner = match[1]
    if (inner === undefined) plain(match[0])
    else runs.push({ text: inner, underline: true })
    from = at + match[0].length
  }
  plain(source.slice(from))
  return runs
}

export interface PointsLayout {
  groupSuffix: number | null
  perQuestion: boolean
}

const MIN_SHARED = 2

export function pointsLayout(groupPoints: readonly number[], hasFormat: boolean): PointsLayout {
  const first = groupPoints[0]
  const shared = hasFormat && first !== undefined && groupPoints.length >= MIN_SHARED && groupPoints.every((points) => points === first)
  return shared ? { groupSuffix: first, perQuestion: false } : { groupSuffix: null, perQuestion: true }
}

export function isPassageText(text: string): boolean {
  return /\n|[.?!]\s+\S/.test(text.trim())
}

export const REVIEW_PICTURE_CLASS = { stem: 'max-h-60 max-w-full', option: 'max-h-32 max-w-full' } as const
