export type PronunciationRule = 'round' | 'curly' | 'box' | 'angle'

export const PRONUNCIATION_RULE_ORDER: readonly PronunciationRule[] = ['round', 'curly', 'box', 'angle']

export const DEFAULT_PRONUNCIATION_RULES: readonly PronunciationRule[] = PRONUNCIATION_RULE_ORDER

export function isPronunciationRule(value: unknown): value is PronunciationRule {
  return value === 'round' || value === 'curly' || value === 'box' || value === 'angle'
}

const SPACE = '[ \\t\\n\\x0B\\f\\r]'
const ANY = '[^\\n\\r\\u0085\\u2028\\u2029]'

const PAIRS: Record<PronunciationRule, readonly [string, string]> = {
  round: ['\\(', '\\)'],
  curly: ['\\{', '\\}'],
  box: ['\\[', '\\]'],
  angle: ['<', '>'],
}

const PATTERNS: Record<PronunciationRule, RegExp> = Object.fromEntries(
  PRONUNCIATION_RULE_ORDER.map((rule) => [rule, new RegExp(`${SPACE}*${PAIRS[rule][0]}${ANY}*?${PAIRS[rule][1]}${SPACE}*`, 'g')]),
) as Record<PronunciationRule, RegExp>

const SPACE_RUN = new RegExp(`${SPACE}{2,}`, 'g')

function trimControlAndSpace(text: string): string {
  let start = 0
  let end = text.length
  while (start < end && text.charCodeAt(start) <= 0x20) start += 1
  while (end > start && text.charCodeAt(end - 1) <= 0x20) end -= 1
  return text.slice(start, end)
}

export function spokenText(text: string, rules: readonly PronunciationRule[] = DEFAULT_PRONUNCIATION_RULES): string {
  if (text.length === 0) return ''
  let result = text
  for (const rule of PRONUNCIATION_RULE_ORDER) {
    if (rules.includes(rule)) result = result.replace(PATTERNS[rule], '')
  }
  return trimControlAndSpace(result.replace(SPACE_RUN, ' '))
}
