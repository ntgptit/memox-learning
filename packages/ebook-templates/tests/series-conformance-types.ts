export const SERIES_RULE_IDS = [
  'volume-files',
  'volume-css-tokens-only',
  'volume-imports',
  'volume-token-table',
  'naming-prefix',
  'series-targets-one-volume',
  'series-layout',
  'series-door',
  'series-layers',
  'series-names',
] as const

export type SeriesRuleId = (typeof SERIES_RULE_IDS)[number]
export type SeriesViolations = Record<SeriesRuleId, string[]>

export interface SeriesException {
  readonly rule: string
  readonly path: string
  readonly adr: string
  readonly reason: string
}

export interface SeriesConformanceConfig {
  readonly classPrefix: Readonly<Record<string, string>>
  readonly exceptions: readonly SeriesException[]
  readonly baseline: Record<SeriesRuleId, Record<string, number>>
}
