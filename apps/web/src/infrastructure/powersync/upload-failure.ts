export class PostgrestUploadError extends Error {
  readonly code: string

  constructor(message: string, code: string) {
    super(message)
    this.name = 'PostgrestError'
    this.code = code
  }
}

export function asThrownUploadFailure(error: unknown): unknown {
  if (error instanceof Error) return error
  if (typeof error !== 'object' || error === null) return error
  const { message, code } = error as { message?: unknown; code?: unknown }
  if (typeof message !== 'string') return error
  return new PostgrestUploadError(message, typeof code === 'string' ? code : '')
}
