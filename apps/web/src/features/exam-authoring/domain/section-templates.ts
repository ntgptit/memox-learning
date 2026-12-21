import type { ManagedTemplate } from './exam-templates'

export const SECTION_LABEL_MAX = 40
export const SECTION_GROUP_COUNT_MAX = 100

export type QuestionContent = 'text' | 'image'

export interface SectionGroupRow {
  key: string
  id: string | null
  label: string
  questionCount: string
  hasPassage: boolean
  questionContent: QuestionContent
  usedBy: number
  original: { label: string; questionCount: number; hasPassage: boolean; questionContent: QuestionContent } | null
}

export interface SectionGroupInput {
  id: string | null
  label: string
  questionCount: number
  hasPassage: boolean
  questionContent: QuestionContent
}

export type SectionRowProblem = { index: number; code: 'label_invalid' | 'label_taken' | 'count_invalid' | 'rename_needed' } | { index: -1; code: 'total_mismatch' }

export type SectionRowsCheck = { ok: true; groups: SectionGroupInput[] } | { ok: false; problems: SectionRowProblem[]; total: number }

const countOf = (row: SectionGroupRow): number | null => {
  const text = row.questionCount.trim()
  if (!/^\d+$/.test(text)) return null
  const value = Number(text)
  return value >= 1 && value <= SECTION_GROUP_COUNT_MAX ? value : null
}

export function rowsFromTemplates(templates: readonly ManagedTemplate[]): SectionGroupRow[] {
  return templates.map((template) => ({
    key: template.id,
    id: template.id,
    label: template.label,
    questionCount: String(template.questionCount),
    hasPassage: template.hasPassage,
    questionContent: template.questionContent,
    usedBy: template.usedBy,
    original: { label: template.label, questionCount: template.questionCount, hasPassage: template.hasPassage, questionContent: template.questionContent },
  }))
}

export function newSectionRow(key: string): SectionGroupRow {
  return { key, id: null, label: '', questionCount: '', hasPassage: false, questionContent: 'text', usedBy: 0, original: null }
}

export function rangesOf(rows: readonly SectionGroupRow[]): { first: number; last: number }[] {
  let next = 1
  return rows.map((row) => {
    const count = countOf(row) ?? 0
    const range = { first: next, last: next + count - 1 }
    next += count
    return range
  })
}

export function moveRow(rows: readonly SectionGroupRow[], index: number, delta: -1 | 1): SectionGroupRow[] {
  const target = index + delta
  const moving = rows[index]
  if (moving === undefined || target < 0 || target >= rows.length) return [...rows]
  const next = rows.filter((_, at) => at !== index)
  next.splice(target, 0, moving)
  return next
}

function needsNewName(row: SectionGroupRow, count: number | null): boolean {
  const original = row.original
  if (original === null || row.usedBy === 0 || count === null) return false
  const structureChanged = count !== original.questionCount || row.hasPassage !== original.hasPassage || row.questionContent !== original.questionContent
  return structureChanged && row.label.trim().toLowerCase() === original.label.toLowerCase()
}

export function checkSectionRows(rows: readonly SectionGroupRow[], sectionCount: number): SectionRowsCheck {
  const problems: SectionRowProblem[] = []
  const seen = new Set<string>()
  let total = 0
  rows.forEach((row, index) => {
    const label = row.label.trim()
    const count = countOf(row)
    total += count ?? 0
    if (label === '' || label.length > SECTION_LABEL_MAX) problems.push({ index, code: 'label_invalid' })
    else if (seen.has(label.toLowerCase())) problems.push({ index, code: 'label_taken' })
    seen.add(label.toLowerCase())
    if (count === null) problems.push({ index, code: 'count_invalid' })
    if (needsNewName(row, count)) problems.push({ index, code: 'rename_needed' })
  })
  if (problems.length === 0 && total !== sectionCount) problems.push({ index: -1, code: 'total_mismatch' })
  if (problems.length > 0) return { ok: false, problems, total }
  return {
    ok: true,
    groups: rows.map((row) => ({ id: row.id, label: row.label.trim(), questionCount: countOf(row) ?? 0, hasPassage: row.hasPassage, questionContent: row.questionContent })),
  }
}

export function removedGroups(templates: readonly ManagedTemplate[], rows: readonly SectionGroupRow[]): string[] {
  const kept = new Set(rows.map((row) => row.id))
  return templates.filter((template) => !kept.has(template.id)).map((template) => template.label)
}
