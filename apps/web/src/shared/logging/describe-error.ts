export function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`
  if (typeof error === 'string') return error
  try {
    return JSON.stringify(error) ?? String(error)
  } catch {
    return String(error)
  }
}

const MAX_CAUSES = 5
const MAX_STACK_FRAMES = 5
const MAX_LINE_LENGTH = 300
const SCRIPT_FOLDER = /https?:\/\/[^\s)]*\//g

interface ErrorLike {
  name: string
  message: string
  stack?: unknown
  status?: unknown
  code?: unknown
  cause?: unknown
}

function isErrorLike(value: unknown): value is ErrorLike {
  if (typeof value !== 'object' || value === null) return false
  const { name, message } = value as Partial<ErrorLike>
  return typeof name === 'string' && typeof message === 'string'
}

function headline(error: ErrorLike): string {
  const facts = [
    typeof error.status === 'number' ? `status=${error.status}` : null,
    typeof error.code === 'string' || typeof error.code === 'number' ? `code=${error.code}` : null,
  ].filter((fact) => fact !== null)
  const line = `${error.name || 'Error'}: ${error.message}`
  return facts.length === 0 ? line : `${line} [${facts.join(' ')}]`
}

function stackFrames(error: ErrorLike): string[] {
  if (typeof error.stack !== 'string') return []
  return error.stack
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at ') || line.includes('@'))
    .slice(0, MAX_STACK_FRAMES)
    .map((line) => `  ${line.replace(SCRIPT_FOLDER, '').slice(0, MAX_LINE_LENGTH)}`)
}

export function describeErrorDetail(error: unknown): string {
  if (!isErrorLike(error)) return describeError(error)
  const lines = [headline(error)]
  let cause: unknown = error.cause
  for (let depth = 0; depth < MAX_CAUSES && cause !== undefined && cause !== null; depth += 1) {
    lines.push(`caused by: ${isErrorLike(cause) ? headline(cause) : describeError(cause)}`)
    cause = isErrorLike(cause) ? cause.cause : undefined
  }
  return [...lines, ...stackFrames(error)].join('\n')
}
