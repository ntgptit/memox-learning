export const decodeAttemptSettings = (raw: unknown, onInvalid: () => void): Record<string, unknown> | null => {
  if (typeof raw !== 'string') return null
  try {
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) return parsed as Record<string, unknown>
  } catch {
    onInvalid()
    return null
  }
  onInvalid()
  return null
}
