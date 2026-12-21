export const decodeAudioPositions = (
  raw: unknown,
  onInvalid: (reason: 'malformed' | 'non-object') => void,
): Record<string, number> | null | undefined => {
  if (raw === undefined || raw === null) return raw
  let parsed: unknown = raw
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw) as unknown
    } catch {
      onInvalid('malformed')
      return undefined
    }
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    onInvalid('non-object')
    return undefined
  }
  const entries = Object.entries(parsed)
  const clean: Record<string, number> = {}
  for (const [key, value] of entries) {
    if (key.length <= 128 && !key.includes('\u0000') && typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 86400) clean[key] = value
  }
  return entries.length > 0 && Object.keys(clean).length === 0 ? undefined : clean
}
