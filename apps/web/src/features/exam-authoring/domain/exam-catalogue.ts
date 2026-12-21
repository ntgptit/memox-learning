export const EXAM_TYPE_CODE_MAX = 32
export const EXAM_TYPE_NAME_MAX = 80
export const EXAM_LEVEL_CODE_MAX = 16
export const EXAM_LEVEL_NAME_MAX = 40
export const EXAM_FORMAT_NAME_MAX = 80
export const EXAM_FORMAT_CODE_MAX = 32

export type ExamDelivery = 'pbt' | 'ibt'

export interface ExamType {
  id: string
  code: string
  name: string
  sortOrder: number
  active: boolean
  formatCount: number
}

export interface ExamFormat {
  id: string
  typeId: string | null
  code: string
  levelCode: string | null
  levelName: string | null
  delivery: ExamDelivery
  name: string
  active: boolean
  frameCount: number
  examCount: number
}

export interface ExamCatalogue {
  types: ExamType[]
  formats: ExamFormat[]
}

export interface ExamTypeInput {
  id: string | null
  code: string
  name: string
  sortOrder: number
  active: boolean
}

export interface ExamFormatInput {
  id: string | null
  typeId: string | null
  levelCode: string | null
  levelName: string | null
  delivery: ExamDelivery
  name: string
  active: boolean
}

export interface ExamTypeDraft {
  id: string | null
  storedCode: string | null
  code: string
  name: string
  sortOrder: string
  active: boolean
}

export interface ExamFormatDraft {
  id: string | null
  stored: Pick<ExamFormat, 'typeId' | 'levelCode' | 'delivery'> | null
  typeId: string
  levelCode: string
  levelName: string
  delivery: ExamDelivery
  name: string
  active: boolean
}

export type ExamTypeProblem = 'code_invalid' | 'name_invalid' | 'sort_invalid'
export type ExamFormatProblem = 'type_required' | 'level_pair' | 'level_code_invalid' | 'level_name_invalid' | 'name_invalid' | 'code_too_long'

export type ExamTypeCheck = { ok: true; input: ExamTypeInput } | { ok: false; problems: readonly ExamTypeProblem[] }
export type ExamFormatCheck = { ok: true; input: ExamFormatInput } | { ok: false; problems: readonly ExamFormatProblem[] }

const CODE_SHAPE = /^[a-z0-9]+(-[a-z0-9]+)*$/

const isCode = (text: string, max: number): boolean => CODE_SHAPE.test(text) && text.length <= max

export function formatCodeOf(typeCode: string, levelCode: string): string {
  return levelCode === '' ? typeCode : `${typeCode}-${levelCode}`
}

export function emptyExamTypeDraft(nextSort: number): ExamTypeDraft {
  return { id: null, storedCode: null, code: '', name: '', sortOrder: String(nextSort), active: true }
}

export function draftFromType(type: ExamType): ExamTypeDraft {
  return { id: type.id, storedCode: type.code, code: type.code, name: type.name, sortOrder: String(type.sortOrder), active: type.active }
}

export function emptyExamFormatDraft(typeId: string): ExamFormatDraft {
  return { id: null, stored: null, typeId, levelCode: '', levelName: '', delivery: 'pbt', name: '', active: true }
}

export function draftFromFormat(format: ExamFormat): ExamFormatDraft {
  return {
    id: format.id,
    stored: { typeId: format.typeId, levelCode: format.levelCode, delivery: format.delivery },
    typeId: format.typeId ?? '',
    levelCode: format.levelCode ?? '',
    levelName: format.levelName ?? '',
    delivery: format.delivery,
    name: format.name,
    active: format.active,
  }
}

export function checkExamTypeDraft(draft: ExamTypeDraft): ExamTypeCheck {
  const problems: ExamTypeProblem[] = []
  const code = draft.storedCode ?? draft.code.trim()
  if (draft.storedCode === null && !isCode(code, EXAM_TYPE_CODE_MAX)) problems.push('code_invalid')
  const name = draft.name.trim()
  if (name === '' || name.length > EXAM_TYPE_NAME_MAX) problems.push('name_invalid')
  const sort = draft.sortOrder.trim()
  if (!/^\d+$/.test(sort) || Number(sort) < 1) problems.push('sort_invalid')
  if (problems.length > 0) return { ok: false, problems }
  return { ok: true, input: { id: draft.id, code, name, sortOrder: Number(sort), active: draft.active } }
}

function checkNewLevel(draft: ExamFormatDraft, types: readonly ExamType[], problems: ExamFormatProblem[]): void {
  const type = types.find((one) => one.id === draft.typeId)
  if (type === undefined) {
    problems.push('type_required')
    return
  }
  const levelCode = draft.levelCode.trim()
  const levelName = draft.levelName.trim()
  if ((levelCode === '') !== (levelName === '')) {
    problems.push('level_pair')
    return
  }
  if (levelCode !== '' && !isCode(levelCode, EXAM_LEVEL_CODE_MAX)) problems.push('level_code_invalid')
  if (levelName.length > EXAM_LEVEL_NAME_MAX) problems.push('level_name_invalid')
  if (formatCodeOf(type.code, levelCode).length > EXAM_FORMAT_CODE_MAX) problems.push('code_too_long')
}

export function checkExamFormatDraft(draft: ExamFormatDraft, types: readonly ExamType[]): ExamFormatCheck {
  const problems: ExamFormatProblem[] = []
  const stored = draft.stored
  if (stored === null) checkNewLevel(draft, types, problems)
  const levelCode = stored === null ? draft.levelCode.trim() : (stored.levelCode ?? '')
  const levelName = draft.levelName.trim()
  if (stored !== null && levelCode !== '' && (levelName === '' || levelName.length > EXAM_LEVEL_NAME_MAX)) problems.push('level_name_invalid')
  const name = draft.name.trim()
  if (name === '' || name.length > EXAM_FORMAT_NAME_MAX) problems.push('name_invalid')
  if (problems.length > 0) return { ok: false, problems }
  return {
    ok: true,
    input: {
      id: draft.id,
      typeId: stored === null ? draft.typeId : stored.typeId,
      levelCode: levelCode === '' ? null : levelCode,
      levelName: levelCode === '' ? null : levelName,
      delivery: stored === null ? draft.delivery : stored.delivery,
      name,
      active: draft.active,
    },
  }
}
