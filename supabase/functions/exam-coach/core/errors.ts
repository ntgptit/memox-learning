/** An error the caller may see: a stable code, an HTTP status and a message safe to show. Anything else is reported as "internal". */
export type CoachErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'not_revealed'
  | 'invalid_request'
  | 'payload_too_large'
  | 'method_not_allowed'
  | 'quota_exceeded'
  | 'conflict'
  | 'in_flight'
  | 'internal'

const STATUS: Record<CoachErrorCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  not_revealed: 403,
  invalid_request: 400,
  payload_too_large: 413,
  method_not_allowed: 405,
  quota_exceeded: 429,
  conflict: 409,
  in_flight: 409,
  internal: 500,
}

export class CoachError extends Error {
  readonly code: CoachErrorCode
  readonly status: number

  constructor(code: CoachErrorCode, message: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'CoachError'
    this.code = code
    this.status = STATUS[code]
  }
}

/** The database's SQLSTATEs (the fc_exams_* routines raise them) as caller-facing errors. */
export function fromSqlState(sqlstate: string | undefined, message: string): CoachError {
  switch (sqlstate) {
    case '42501':
      return new CoachError('unauthenticated', 'Sign in again.')
    case '22023':
      if (message === 'attempt_in_progress') return new CoachError('not_revealed', 'Submit the mock attempt first.')
      return new CoachError('not_found', 'Unknown attempt, question or submission.')
    case '55000':
      return new CoachError('conflict', message)
    default:
      return new CoachError('internal', 'The request could not be completed.', new Error(message))
  }
}
