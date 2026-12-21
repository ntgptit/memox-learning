/** An error the caller may see: a stable code, an HTTP status and a message safe to show. Anything else is reported as "internal". */
export type ClassInviteErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'invalid_request'
  | 'payload_too_large'
  | 'method_not_allowed'
  | 'conflict'
  | 'too_many'
  | 'unavailable'
  | 'internal'

const STATUS: Record<ClassInviteErrorCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  invalid_request: 400,
  payload_too_large: 413,
  method_not_allowed: 405,
  conflict: 409,
  too_many: 429,
  unavailable: 502,
  internal: 500,
}

export class ClassInviteError extends Error {
  readonly code: ClassInviteErrorCode
  readonly status: number

  constructor(code: ClassInviteErrorCode, message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'ClassInviteError'
    this.code = code
    this.status = STATUS[code]
  }
}

/** The SQLSTATEs the invite functions raise (migration 20261125020000) as caller-facing errors. */
export function fromSqlState(sqlstate: string | undefined, message: string): ClassInviteError {
  switch (sqlstate) {
    case '42501':
      return new ClassInviteError('forbidden', 'Only a teacher of this class may invite to it.')
    case '23514':
      return new ClassInviteError('conflict', 'This class cannot take invitations now.')
    case '53400':
      return new ClassInviteError('too_many', 'Too many invitations. Try again later.')
    default:
      return new ClassInviteError('internal', 'The request could not be completed.', new Error(message))
  }
}
