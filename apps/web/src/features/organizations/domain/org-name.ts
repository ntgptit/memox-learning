export const ORG_NAME_MAX = 120

export type OrgNameProblem = 'required' | 'too_long' | 'unchanged'

export type OrgNameCheck = { ok: true; name: string } | { ok: false; problem: OrgNameProblem }

export function checkOrgName(draft: string, current: string): OrgNameCheck {
  const name = draft.trim()
  if (name === '') return { ok: false, problem: 'required' }
  if (name.length > ORG_NAME_MAX) return { ok: false, problem: 'too_long' }
  if (name === current) return { ok: false, problem: 'unchanged' }
  return { ok: true, name }
}
