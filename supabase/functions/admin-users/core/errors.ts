/** An error the caller may see: a stable code, an HTTP status and a message safe to show. Anything else is reported as "internal". */
export type AdminUsersErrorCode = 'unauthenticated' | 'forbidden' | 'invalid_request' | 'payload_too_large' | 'method_not_allowed' | 'conflict' | 'too_many' | 'unavailable' | 'internal'

const STATUS: Record<AdminUsersErrorCode, number> = {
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

export class AdminUsersError extends Error {
  readonly code: AdminUsersErrorCode
  readonly status: number

  constructor(code: AdminUsersErrorCode, message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'AdminUsersError'
    this.code = code
    this.status = STATUS[code]
  }
}

/** The SQLSTATEs of the service_admin_* functions as caller-facing errors. */
export function fromSqlState(sqlstate: string | undefined, message: string): AdminUsersError {
  switch (sqlstate) {
    case '42501':
      return new AdminUsersError('forbidden', 'Only an administrator may do this.')
    case '53400':
      return new AdminUsersError('too_many', 'Too many invitations in the last hour. Try again later.')
    default:
      return new AdminUsersError('internal', 'The request could not be completed.', new Error(message))
  }
}
