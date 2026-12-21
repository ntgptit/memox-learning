export const ROLE_NAME_MAX = 64
export const ROLE_DESCRIPTION_MAX = 500

export interface RoleDraft {
  name: string
  description: string
  permissions: readonly string[]
}

export interface RoleDraftErrors {
  name?: 'required' | 'tooLong'
  description?: 'tooLong'
  permissions?: 'required'
}

export function validateRoleDraft(draft: RoleDraft): RoleDraftErrors {
  const errors: RoleDraftErrors = {}
  const name = draft.name.trim()
  if (name === '') errors.name = 'required'
  else if ([...name].length > ROLE_NAME_MAX) errors.name = 'tooLong'
  if ([...draft.description.trim()].length > ROLE_DESCRIPTION_MAX) errors.description = 'tooLong'
  if (draft.permissions.length === 0) errors.permissions = 'required'
  return errors
}
