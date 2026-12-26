const LEADING_NUMBER_RE = /^(\d+)\.\s+([\s\S]+)$/
const LEADING_RANGE_RE = /^(\[\d+~\d+\])\s+([\s\S]+)$/

export function splitLeadingPromptNumber(source: string | undefined): { readonly num?: string; readonly range?: string; readonly text?: string } {
  if (!source) return {}
  const trimmed = source.trim()
  const match = LEADING_NUMBER_RE.exec(trimmed)
  if (match) return { num: match[1], text: match[2] }
  const rangeMatch = LEADING_RANGE_RE.exec(trimmed)
  if (rangeMatch) return { range: rangeMatch[1], text: rangeMatch[2] }
  return { text: source }
}
