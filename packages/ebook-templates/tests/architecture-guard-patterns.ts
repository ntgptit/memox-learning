import { posix } from 'node:path'

import { type TsApi, type TsNode, loadTs } from './architecture-guard-checks.ts'

/**
 * ADR-0016: the rules that keep the four patterns of ADR-0011 from being walked around.
 *   Builder                  a kit is what defineEbookKit returned              checkKitCasts
 *   Abstract Factory         a volume takes the kit of its series as it is     checkVolumeKit
 *   Strategy                 Core reaches a strategy through the kit           checkCoreStrategySource
 *   Chain of Responsibility  only the grading chain grades an answer           checkGradeMinting
 */
const BUILDER = 'src/core/kit/builder.ts'
export const GRADING_FILE = 'src/core/schema/grading.ts'
const STRATEGIES = 'src/core/strategies'
/** The door of the package (`@memox/ebook-templates/renderer`): it hands the strategies of Core to the app, so Core does not take them back from it. */
const PACKAGE_DOOR = 'src/core/renderer/index.ts'
const KIT_TYPE = /\b(EbookTemplateKit|EbookVolumeDefinition)\b/
const VOLUME_INDEX = /^src\/volumes\/([^/]+)\/[^/]+\/index\.ts$/
/** A status of the grading chain that is also an everyday word for a document; alone it does not make a value a grade. */
const EVERYDAY_STATUS = new Set(['draft'])
const ONLY_GRADING = 'only core/schema/grading.ts grades an answer (evaluateGradeGuardChain)'
const AS_IT_IS = 'a volume takes its kit from the door of its series as it is'

const at = (node: TsNode | undefined, key: string): TsNode | undefined => (node as unknown as Record<string, TsNode | undefined> | undefined)?.[key]
const listAt = (node: TsNode | undefined, key: string): readonly TsNode[] => (node as unknown as Record<string, readonly TsNode[] | undefined> | undefined)?.[key] ?? []
const flag = (node: TsNode | undefined, key: string): boolean => (node as unknown as Record<string, unknown> | undefined)?.[key] === true
function textOf(node: TsNode | undefined): string | undefined {
  const text = (node as unknown as { text?: unknown } | undefined)?.text
  return typeof text === 'string' ? text : undefined
}

interface Parsed {
  readonly ts: TsApi
  readonly sf: TsNode
  readonly K: Record<string, number>
  lineOf(node: TsNode): number
  walk(visit: (node: TsNode) => void): void
}

let lastParsed: { readonly rel: string; readonly source: string; readonly parsed: Parsed } | null = null

/** One syntax tree per file for the four checks, which run on a file one after the other. */
function parse(repoRoot: string, rel: string, source: string): Parsed {
  if (lastParsed !== null && lastParsed.rel === rel && lastParsed.source === source) return lastParsed.parsed
  const ts = loadTs(repoRoot)
  const sf = ts.createSourceFile(rel, source, ts.ScriptTarget.Latest, true, rel.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const walk = (visit: (node: TsNode) => void) => {
    const down = (node: TsNode): void => {
      visit(node)
      ts.forEachChild(node, down)
    }
    down(sf)
  }
  const parsed: Parsed = { ts, sf, K: ts.SyntaxKind, lineOf: (node) => (sf.getLineAndCharacterOfPosition?.(node.getStart(sf)).line ?? 0) + 1, walk }
  lastParsed = { rel, source, parsed }
  return parsed
}

/** The folder a specifier names when it names an index: `./x`, `./x/`, `./x/index` and `./x/index.ts` are one module. */
function folderOf(rel: string, specifier: string): string {
  return posix.normalize(posix.join(posix.dirname(rel), specifier)).replace(/\/$/, '').replace(/\/index(?:\.tsx?)?$/, '')
}

/** The key of a property however it is written: `status`, `'status'`, `['status']`, `get status()`. */
function keyOf(K: Record<string, number>, property: TsNode): string | undefined {
  const name = at(property, 'name')
  if (name?.kind !== K.ComputedPropertyName) return textOf(name)
  const expression = at(name, 'expression')
  return expression?.kind === K.StringLiteral || expression?.kind === K.NoSubstitutionTemplateLiteral ? textOf(expression) : undefined
}

/** `import type …`. */
function isTypeOnlyClause(K: Record<string, number>, clause: TsNode): boolean {
  return flag(clause, 'isTypeOnly') || (clause as unknown as { phaseModifier?: number }).phaseModifier === K.TypeKeyword
}

/** Builder: outside the builder, nothing turns a value into a kit, or into a volume that holds one, by a cast. */
export function checkKitCasts(repoRoot: string, rel: string, source: string): string[] {
  if (rel === BUILDER || !KIT_TYPE.test(source)) return []
  const { sf, K, lineOf, walk } = parse(repoRoot, rel, source)
  const found: string[] = []
  walk((node) => {
    if (node.kind !== K.AsExpression && node.kind !== K.TypeAssertionExpression) return
    const name = KIT_TYPE.exec(at(node, 'type')?.getText(sf) ?? '')?.[1]
    if (name !== undefined) found.push(`${rel}:${String(lineOf(node))}: casts to ${name}; a kit is built by defineEbookKit or extendEbookKit (core/kit/builder.ts)`)
  })
  return found
}

/** Abstract Factory: the kit of a volume is the kit its series hands out at its door, or a call of the factory handed out there. */
export function checkVolumeKit(repoRoot: string, rel: string, source: string): string[] {
  const series = VOLUME_INDEX.exec(rel)?.[1]
  if (series === undefined) return []
  const { sf, K, lineOf, walk } = parse(repoRoot, rel, source)
  const door = `src/series/${series}/index.ts`
  const fromDoor = new Set<string>()
  for (const statement of listAt(sf, 'statements')) {
    if (statement.kind !== K.ImportDeclaration) continue
    const specifier = textOf(at(statement, 'moduleSpecifier')) ?? ''
    if (!specifier.startsWith('.') || posix.normalize(posix.join(posix.dirname(rel), specifier)) !== door) continue
    const clause = at(statement, 'importClause')
    if (clause === undefined || isTypeOnlyClause(K, clause)) continue
    for (const element of listAt(at(clause, 'namedBindings'), 'elements')) {
      const local = textOf(at(element, 'name'))
      if (local !== undefined && !flag(element, 'isTypeOnly')) fromDoor.add(local)
    }
  }
  const isFromDoor = (node: TsNode | undefined): boolean => node !== undefined && node.kind === K.Identifier && fromDoor.has(textOf(node) ?? '')
  const takenAsItIs = (value: TsNode | undefined): boolean => isFromDoor(value) || (value?.kind === K.CallExpression && isFromDoor(at(value, 'expression')))
  const how = 'an imported <stem>SeriesKit, or a call of an imported create<Stem>SeriesKit'
  const found: string[] = []
  let named = false
  walk((node) => {
    if ((node.kind === K.SpreadAssignment || node.kind === K.SpreadElement) && isFromDoor(at(node, 'expression'))) {
      found.push(`${rel}:${String(lineOf(node))}: spreads ${textOf(at(node, 'expression')) ?? ''}; ${AS_IT_IS}, it does not put one together`)
    }
    if (textOf(at(node, 'name')) !== 'kit') return
    if (node.kind === K.ShorthandPropertyAssignment) {
      named = true
      found.push(`${rel}:${String(lineOf(node))}: kit is a value made in the volume; ${AS_IT_IS}: ${how}`)
    }
    if (node.kind === K.PropertyAssignment) {
      named = true
      const value = at(node, 'initializer')
      if (!takenAsItIs(value)) found.push(`${rel}:${String(lineOf(node))}: kit is "${(value?.getText(sf) ?? '').replace(/\s+/g, ' ').slice(0, 60)}"; ${AS_IT_IS}: ${how}`)
    }
  })
  if (!named) found.push(`${rel}: names no kit; a volume takes it from the door of its series (kit: <stem>SeriesKit)`)
  return found
}

/** Strategy: outside core/kit and core/strategies, Core imports no value from core/strategies, nor from the door that re-exports them; it asks the kit. */
export function checkCoreStrategySource(repoRoot: string, rel: string, source: string): string[] {
  if (!rel.startsWith('src/core/') || rel.startsWith('src/core/kit/') || rel.startsWith('src/core/strategies/') || rel === PACKAGE_DOOR) return []
  if (!/strategies|renderer|index|['"]\.{1,2}\/?['"]/.test(source)) return []
  const { sf, K, lineOf, walk } = parse(repoRoot, rel, source)
  const door = folderOf(PACKAGE_DOOR, './index.ts')
  const intoStrategies = (specifier: string | undefined): specifier is string => {
    if (specifier === undefined || !specifier.startsWith('.')) return false
    const target = folderOf(rel, specifier)
    return target === STRATEGIES || target.startsWith(`${STRATEGIES}/`) || target === door
  }
  const found: string[] = []
  const report = (node: TsNode, names: readonly string[], specifier: string) => {
    if (names.length === 0) return
    found.push(`${rel}:${String(lineOf(node))}: takes ${names.join(', ')} from "${specifier}"; outside core/kit and core/strategies, Core reaches a strategy through the kit (useKit().strategies) and imports only types from core/strategies`)
  }
  const valueNames = (bindings: TsNode | undefined): string[] =>
    listAt(bindings, 'elements')
      .filter((element) => !flag(element, 'isTypeOnly'))
      .map((element) => textOf(at(element, 'propertyName')) ?? textOf(at(element, 'name')) ?? '?')

  for (const statement of listAt(sf, 'statements')) {
    const specifier = textOf(at(statement, 'moduleSpecifier'))
    if (!intoStrategies(specifier)) continue
    if (statement.kind === K.ImportDeclaration) {
      const clause = at(statement, 'importClause')
      if (clause === undefined) report(statement, ['the module'], specifier)
      else {
        if (isTypeOnlyClause(K, clause)) continue
        const bindings = at(clause, 'namedBindings')
        const standard = textOf(at(clause, 'name'))
        report(statement, [...(standard === undefined ? [] : [standard]), ...(bindings?.kind === K.NamespaceImport ? ['everything'] : valueNames(bindings))], specifier)
      }
    }
    if (statement.kind === K.ExportDeclaration && !flag(statement, 'isTypeOnly')) {
      const clause = at(statement, 'exportClause')
      report(statement, clause === undefined || clause.kind !== K.NamedExports ? ['everything'] : valueNames(clause), specifier)
    }
  }
  walk((node) => {
    if (node.kind !== K.CallExpression || at(node, 'expression')?.kind !== K.ImportKeyword) return
    const specifier = textOf(listAt(node, 'arguments')[0])
    if (intoStrategies(specifier)) report(node, ['the module, lazily,'], specifier)
  })
  return found
}

/** The statuses an answer can be given, read from the type of grading.ts. */
export function gradeStatusesOf(gradingSource: string): string[] {
  const union = /export type EbookItemGradeStatus\s*=([^\n;]+)/.exec(gradingSource)?.[1] ?? ''
  return [...union.matchAll(/'([a-z_]+)'/g)].map((match) => match[1]!)
}

/**
 * Chain of Responsibility: a grade result is made by the grading chain only. Elsewhere no object carries `itemId` with
 * `status`, and no `status` is given one of the statuses of the chain; reading and comparing a status is everyone's right.
 */
export function checkGradeMinting(repoRoot: string, rel: string, source: string, statuses: readonly string[]): string[] {
  if (rel === GRADING_FILE || !/\bstatus\b/.test(source)) return []
  const { ts, K, lineOf, walk } = parse(repoRoot, rel, source)
  const words = new Set(statuses.filter((status) => !EVERYDAY_STATUS.has(status)))
  const equality = new Set([K.EqualsEqualsEqualsToken, K.ExclamationEqualsEqualsToken, K.EqualsEqualsToken, K.ExclamationEqualsToken])
  const isCompared = (node: TsNode): boolean => node.parent !== undefined && ts.isBinaryExpression(node.parent) && equality.has(node.parent.operatorToken.kind)
  const givenGrade = (value: TsNode | undefined): string | undefined => {
    if (value === undefined) return undefined
    let word: string | undefined
    const down = (node: TsNode): void => {
      const text = node.kind === K.StringLiteral || node.kind === K.NoSubstitutionTemplateLiteral ? textOf(node) : undefined
      if (word === undefined && text !== undefined && words.has(text) && !isCompared(node)) word = text
      if (word === undefined) ts.forEachChild(node, down)
    }
    down(value)
    return word
  }
  const found: string[] = []
  const results = new Set<TsNode>()
  walk((node) => {
    if (node.kind === K.ObjectLiteralExpression) {
      const names = listAt(node, 'properties').map((property) => keyOf(K, property))
      if (!names.includes('itemId') || !names.includes('status')) return
      results.add(node)
      found.push(`${rel}:${String(lineOf(node))}: builds a grade result ({ itemId, status }); ${ONLY_GRADING}`)
    }
    if (node.kind !== K.PropertyAssignment || keyOf(K, node) !== 'status' || (node.parent !== undefined && results.has(node.parent))) return
    const word = givenGrade(at(node, 'initializer'))
    if (word !== undefined) found.push(`${rel}:${String(lineOf(node))}: sets status to the grade "${word}"; ${ONLY_GRADING}`)
  })
  return found
}
