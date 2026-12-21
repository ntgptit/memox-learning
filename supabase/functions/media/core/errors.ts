/** An error the caller may see: a stable code, an HTTP status and a message safe to show. Anything else is reported as "internal". */
export type MediaErrorCode =
  | 'unauthenticated'
  | 'forbidden'
  | 'not_found'
  | 'invalid_request'
  | 'payload_too_large'
  | 'method_not_allowed'
  | 'rule_violation'
  | 'rejected'
  | 'conflict'
  | 'not_ready'
  | 'too_many'
  | 'quota_exceeded'
  | 'storage_unavailable'
  | 'internal'

const STATUS: Record<MediaErrorCode, number> = {
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  invalid_request: 400,
  payload_too_large: 413,
  method_not_allowed: 405,
  rule_violation: 422,
  rejected: 422,
  conflict: 409,
  not_ready: 409,
  too_many: 429,
  quota_exceeded: 409,
  storage_unavailable: 502,
  internal: 500,
}

export class MediaError extends Error {
  readonly code: MediaErrorCode
  readonly status: number
  /** The SQLSTATE of the database error behind it, when there was one (the admin screen maps 23514 to "a rule refused it"). */
  readonly sqlstate: string | undefined

  constructor(code: MediaErrorCode, message: string, sqlstate?: string, cause?: unknown) {
    super(message, { cause })
    this.name = 'MediaError'
    this.code = code
    this.status = STATUS[code]
    this.sqlstate = sqlstate
  }
}

/** The database's SQLSTATEs (the service_media_* functions raise them) as caller-facing errors. */
export function fromSqlState(sqlstate: string | undefined, message: string): MediaError {
  switch (sqlstate) {
    case '42501':
      return new MediaError('forbidden', 'You may not do this.', sqlstate)
    case '22023':
      return new MediaError('not_found', 'Unknown file or upload.', sqlstate)
    case '23514':
      return new MediaError('rule_violation', message, sqlstate)
    case '23503':
      return new MediaError('conflict', 'The file is still in use.', sqlstate)
    case '23505':
      return new MediaError('conflict', 'This upload already exists.', sqlstate)
    case '53400':
      return new MediaError('too_many', 'Too many uploads in progress.', sqlstate)
    // A teacher's own media is over their storage quota (WBS-EDU-BE-014): they must delete files first.
    case '53100':
      return new MediaError('quota_exceeded', 'Your media storage is full. Delete some files first.', sqlstate)
    case '55000':
      return new MediaError('conflict', message, sqlstate)
    default:
      return new MediaError('internal', 'The request could not be completed.', sqlstate, new Error(message))
  }
}
