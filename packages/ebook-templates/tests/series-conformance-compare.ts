import { ABSOLUTE_RULE_IDS, SERIES_RULE_IDS, type SeriesException, type SeriesRuleId, type SeriesViolations } from './series-conformance-types.ts'

const MIN_REASON_LENGTH = 20

/**
 * The series this tree has that main did not know where the branch left it: neither a folder of src/volumes/ there,
 * nor a prefix registered in its series-conformance.json. A series is announced on main before its first volume is written.
 */
export function unregisteredSeries(now: readonly string[], before: readonly string[], registeredBefore: readonly string[]): string[] {
  const known = new Set([...before, ...registeredBefore])
  return now.filter((series) => !known.has(series)).sort()
}

export const BOOK_FILE_LINE_LIMIT = 300

/**
 * The files of the series and the volumes that are too long: past the limit, or, for a file that was already past it
 * where the branch left main, longer than it was there. A file under a new path starts with no allowance.
 */
export function overgrownBookFiles(now: Readonly<Record<string, number>>, before: Readonly<Record<string, number>>): string[] {
  const findings: string[] = []
  for (const rel of Object.keys(now).sort()) {
    const lines = now[rel] ?? 0
    const inherited = before[rel] ?? 0
    if (lines <= Math.max(BOOK_FILE_LINE_LIMIT, inherited)) continue
    const limit = inherited > BOOK_FILE_LINE_LIMIT ? `${String(inherited)} (its length on main)` : String(BOOK_FILE_LINE_LIMIT)
    findings.push(`${rel}: ${String(lines)} lines, the limit is ${limit}`)
  }
  return findings
}

export function pathKeyOf(message: string): string {
  return message.slice(0, message.indexOf(': '))
}

export function countByPath(messages: readonly string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const key of messages.map(pathKeyOf).sort()) counts[key] = (counts[key] ?? 0) + 1
  return counts
}

export function applyExceptions(violations: SeriesViolations, exceptions: readonly SeriesException[]): SeriesViolations {
  const excepted = new Set(exceptions.map((exception) => `${exception.rule}\n${exception.path}`))
  return Object.fromEntries(
    SERIES_RULE_IDS.map((rule) => [rule, violations[rule].filter((message) => !excepted.has(`${rule}\n${pathKeyOf(message)}`))]),
  ) as SeriesViolations
}

export function validateExceptions(exceptions: readonly SeriesException[], violations: SeriesViolations, adrExists: (adr: string) => boolean): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  for (const exception of exceptions) {
    const label = `exception ${exception.rule} @ ${exception.path}`
    if (seen.has(label)) problems.push(`${label}: listed twice`)
    seen.add(label)
    if (!(SERIES_RULE_IDS as readonly string[]).includes(exception.rule)) {
      problems.push(`${label}: unknown rule; use one of ${SERIES_RULE_IDS.join(', ')}`)
      continue
    }
    if (ABSOLUTE_RULE_IDS.includes(exception.rule as SeriesRuleId)) {
      problems.push(`${label}: this rule takes no exception; fix the finding`)
      continue
    }
    if (!violations[exception.rule as SeriesRuleId].some((message) => pathKeyOf(message) === exception.path)) {
      problems.push(`${label}: the path no longer breaks the rule; remove the exception`)
    }
    if (!/^\d{4}$/.test(exception.adr)) problems.push(`${label}: adr must be the four digits of a decision in docs/architecture/decisions/`)
    else if (!adrExists(exception.adr)) problems.push(`${label}: docs/architecture/decisions/${exception.adr}-*.md does not exist`)
    if (exception.reason.trim().length < MIN_REASON_LENGTH) problems.push(`${label}: reason must say why this volume may differ (${MIN_REASON_LENGTH} characters or more)`)
  }
  return problems
}

export function compareWithBaseline(
  actual: Record<SeriesRuleId, Record<string, number>>,
  baseline: Record<SeriesRuleId, Record<string, number>>,
): { worse: string[]; stale: string[] } {
  const worse: string[] = []
  const stale: string[] = []
  for (const rule of SERIES_RULE_IDS) {
    const now = actual[rule] ?? {}
    const before = baseline[rule] ?? {}
    for (const key of [...new Set([...Object.keys(now), ...Object.keys(before)])].sort()) {
      const line = `${rule}: ${key}: baseline ${before[key] ?? 0}, now ${now[key] ?? 0}`
      if ((now[key] ?? 0) > (before[key] ?? 0)) worse.push(line)
      if ((now[key] ?? 0) < (before[key] ?? 0)) stale.push(line)
    }
  }
  return { worse, stale }
}

type Counts = Record<SeriesRuleId, Record<string, number>>

/** Counts by rule and by owner: the series of the path, or "core". Files of one series may trade violations, its total may not grow. */
export function totalsBySeries(counts: Counts): Counts {
  const totals = Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, {} as Record<string, number>])) as Counts
  for (const rule of SERIES_RULE_IDS) {
    for (const [path, count] of Object.entries(counts[rule] ?? {})) {
      const owner = /^src\/(?:series|volumes)\/([^/]+)/.exec(path)?.[1] ?? 'core'
      totals[rule][owner] = (totals[rule][owner] ?? 0) + count
    }
  }
  return totals
}

/** What `now` has more of than `before`, by rule and by series, under the exceptions `before` was allowed. */
export function addedSince(now: SeriesViolations, before: SeriesViolations, exceptions: readonly SeriesException[]): string[] {
  const totals = (violations: SeriesViolations) => {
    const allowed = applyExceptions(violations, exceptions)
    return totalsBySeries(Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, countByPath(allowed[rule])])) as Counts)
  }
  return compareTotals(totals(now), totals(before))
}

/**
 * What a rewritten baseline is held to, by rule and by series: the baseline of the file, and, for a rule the file does not
 * list yet (a rule the guard has just gained), what the tree the branch left main with holds under that rule. With no such
 * tree (`atBranchPoint` null) a new rule has no first numbers to take, and is returned in `unseeded`.
 */
export function baselineCeiling(baseline: Partial<Counts>, atBranchPoint: Counts | null): { ceiling: Counts; unseeded: SeriesRuleId[] } {
  const listed = (rule: SeriesRuleId) => baseline[rule] !== undefined
  const fromFile = totalsBySeries(Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, baseline[rule] ?? {}])) as Counts)
  const fromMain = atBranchPoint === null ? null : totalsBySeries(atBranchPoint)
  return {
    ceiling: Object.fromEntries(SERIES_RULE_IDS.map((rule) => [rule, listed(rule) ? fromFile[rule] : (fromMain?.[rule] ?? {})])) as Counts,
    unseeded: fromMain === null ? SERIES_RULE_IDS.filter((rule) => !listed(rule)) : [],
  }
}

export function compareTotals(now: Counts, before: Counts): string[] {
  const grew: string[] = []
  for (const rule of SERIES_RULE_IDS) {
    for (const [owner, count] of Object.entries(now[rule] ?? {})) {
      const was = before[rule]?.[owner] ?? 0
      if (count > was) grew.push(`${rule}: ${owner}: was ${was}, now ${count}`)
    }
  }
  return grew.sort()
}
