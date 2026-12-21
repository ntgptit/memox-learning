export function groupJoinCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code
}

export function initialsOf(name: string | null): string {
  const words = (name ?? '').trim().split(/\s+/).filter((word) => word !== '')
  if (words.length === 0) return '?'
  const first = Array.from(words[0] ?? '')[0] ?? ''
  const last = words.length > 1 ? (Array.from(words.at(-1) ?? '')[0] ?? '') : ''
  return (first + last).toLocaleUpperCase()
}

export const JOIN_CODE_LENGTH = 8

export function normalizeJoinCode(input: string): string {
  return input.toLocaleUpperCase('en-US').replace(/[^A-Z0-9]/g, '').slice(0, JOIN_CODE_LENGTH)
}

export const DISPLAY_NAME_MAX = 60

export const CLASS_NAME_MAX = 80
