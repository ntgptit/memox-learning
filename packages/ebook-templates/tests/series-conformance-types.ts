/** The rules of ADR-0011 (the layers and the patterns of Core) and of ADR-0016 (what keeps the patterns from being walked around), found by architecture-guard-scan.ts. */
export const ARCHITECTURE_RULE_IDS = [
  'layer-imports',
  'volume-css-scope',
  'web-imports-fixtures',
  'core-css-containment',
  'css-dom-coupling',
  'core-names-book',
  'core-reads-appearance',
  'strategy-flags',
  'book-reads-children',
  'css-specificity-tie',
  'dark-on-light-paper',
  'imports-followable',
  'kit-built-by-builder',
  'volume-kit-from-door',
  'core-strategy-from-kit',
  'grade-only-in-grading',
] as const

export type ArchitectureRuleId = (typeof ARCHITECTURE_RULE_IDS)[number]

/** Every rule the guard of the package keeps: the series rules of ADR-0014 and ADR-0015, then the rules of ADR-0011. One baseline, one way to compare. */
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
  ...ARCHITECTURE_RULE_IDS,
] as const

export type SeriesRuleId = (typeof SERIES_RULE_IDS)[number]

/**
 * The rules no baseline and no exception can excuse: one finding fails the guard. They are the checks of ADR-0011 that never had
 * an allowance, the two rules of ADR-0016 the tree kept from their first day, and the rules whose debt reached zero, each from the
 * change that took its last finding out of the baseline (all 2026-12-26): core-names-book since Core stopped naming any book,
 * core-strategy-from-kit since the aside context and the capsule view left core/strategies, css-specificity-tie and
 * css-dom-coupling since the TOPIK series outranks Core by its selectors and holds on to hooks of Core, not to its tags,
 * naming-prefix since the Sejong stylesheets pick the boxes of Core by the role Core names on them, not by a utility class.
 */
export const ABSOLUTE_RULE_IDS: readonly SeriesRuleId[] = [
  'layer-imports',
  'volume-css-scope',
  'web-imports-fixtures',
  'core-css-containment',
  'core-names-book',
  'core-reads-appearance',
  'core-strategy-from-kit',
  'css-dom-coupling',
  'css-specificity-tie',
  'naming-prefix',
  'strategy-flags',
  'book-reads-children',
  'dark-on-light-paper',
  'imports-followable',
  'kit-built-by-builder',
  'grade-only-in-grading',
]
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
