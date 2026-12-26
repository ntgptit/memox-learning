import { createRequire } from 'node:module'
import { join } from 'node:path'

import { parseCssRules } from './architecture-guard-css.ts'

export interface TsApi {
  readonly ScriptTarget: { readonly Latest: number }
  readonly ScriptKind: { readonly TSX: number; readonly TS: number }
  readonly SyntaxKind: Record<string, number>
  createSourceFile(fileName: string, sourceText: string, languageVersion: number, setParentNodes?: boolean, scriptKind?: number): TsNode
  forEachChild<T>(node: TsNode, cbNode: (node: TsNode) => T | undefined): T | undefined
  isIdentifier(node: TsNode): node is TsNode & { readonly text: string }
  isPropertyAccessExpression(node: TsNode): node is TsNode & { readonly expression: TsNode; readonly name: TsNode & { readonly text: string } }
  isBinaryExpression(node: TsNode): node is TsNode & { readonly left: TsNode; readonly operatorToken: TsNode; readonly right: TsNode }
  isSwitchStatement(node: TsNode): node is TsNode & { readonly expression: TsNode }
  isCallExpression(node: TsNode): node is TsNode & { readonly expression: TsNode; readonly arguments: readonly TsNode[] }
  isElementAccessExpression(node: TsNode): node is TsNode & { readonly expression: TsNode; readonly argumentExpression: TsNode }
  isVariableDeclaration(node: TsNode): node is TsNode & { readonly name: TsNode; readonly initializer?: TsNode }
  isParameter(node: TsNode): node is TsNode & { readonly name: TsNode }
  isObjectBindingPattern(node: TsNode): node is TsNode & { readonly elements: readonly (TsNode & { readonly propertyName?: TsNode; readonly name: TsNode })[] }
  isBindingElement(node: TsNode): node is TsNode & { readonly propertyName?: TsNode; readonly name: TsNode }
  isInterfaceDeclaration(node: TsNode): node is TsNode & { readonly name: TsNode & { readonly text: string }; readonly members: readonly TsNode[] }
  isTypeAliasDeclaration(node: TsNode): node is TsNode & { readonly name: TsNode & { readonly text: string }; readonly type: TsNode }
  isTypeLiteralNode(node: TsNode): node is TsNode & { readonly members: readonly TsNode[] }
  isTypeReferenceNode(node: TsNode): node is TsNode & { readonly typeName: TsNode }
  isPropertySignature(node: TsNode): node is TsNode & { readonly name: TsNode; readonly type?: TsNode }
  isUnionTypeNode(node: TsNode): node is TsNode & { readonly types: readonly TsNode[] }
  isLiteralTypeNode(node: TsNode): node is TsNode & { readonly literal: TsNode }
  isJsxAttribute(node: TsNode): node is TsNode & { readonly name: TsNode; readonly initializer?: TsNode }
  isJsxExpression(node: TsNode): node is TsNode & { readonly expression?: TsNode }
  isPropertyAssignment(node: TsNode): node is TsNode & { readonly name: TsNode; readonly initializer: TsNode }
  isShorthandPropertyAssignment(node: TsNode): node is TsNode & { readonly name: TsNode }
  isParenthesizedExpression(node: TsNode): node is TsNode & { readonly expression: TsNode }
  isStringLiteral(node: TsNode): node is TsNode & { readonly text: string }
}

export interface TsNode {
  readonly kind: number
  readonly pos: number
  readonly end: number
  readonly parent?: TsNode
  getStart(sourceFile?: TsNode): number
  getText(sourceFile?: TsNode): string
  getLineAndCharacterOfPosition?(pos: number): { readonly line: number; readonly character: number }
}

let cachedTs: TsApi | null = null

export function loadTs(repoRoot: string): TsApi {
  if (cachedTs !== null) return cachedTs
  const req = createRequire(join(repoRoot, 'apps/web/package.json'))
  cachedTs = req('@typescript/typescript6') as TsApi
  return cachedTs
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '')
}

const STANDARD_NON_CORE_CLASSES = new Set([
  'dark',
  'sr-only',
  'contents',
  'hidden',
  'block',
  'inline',
  'flex',
  'grid',
  'relative',
  'absolute',
  'static',
  'not',
])

export interface KnownBooks {
  readonly series: readonly string[]
  readonly prefixes: readonly string[]
}

const escapeForRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const NEVER_MATCHES = /(?!)/g

/** `[data-<prefix or folder of a series>-…]`: an attribute a series named after itself. */
function privateDataAttrRe(books: KnownBooks): RegExp {
  const owners = [...books.prefixes.map((prefix) => prefix.replace(/-$/, '')), ...books.series].filter((name) => name !== '')
  if (owners.length === 0) return NEVER_MATCHES
  return new RegExp(`\\[(data-(?:${owners.map(escapeForRegExp).join('|')})-[a-z0-9_-]*)`, 'g')
}

export function collectPrivateStyleTokens(
  coreCssContents: readonly string[],
  bookCssContents: readonly string[],
  books: KnownBooks,
): { classes: Set<string>; dataAttrs: Set<string> } {
  const privateDataAttr = privateDataAttrRe(books)
  const coreClasses = new Set<string>()
  for (const css of coreCssContents) {
    const clean = stripCssComments(css)
    for (const m of clean.matchAll(/\.([a-z][a-z0-9_-]*)/g)) {
      if (m[1]) coreClasses.add(m[1])
    }
  }

  const classes = new Set<string>()
  const dataAttrs = new Set<string>()
  for (const css of bookCssContents) {
    const clean = stripCssComments(css)
      .replace(/@import\s+[^;]+;/g, ' ')
      .replace(/['"][^'"]*['"]/g, ' ')
    const strippedRules = clean.replace(/\{[^{}]*\}/g, ' ')
    for (const m of strippedRules.matchAll(/\.([a-z][a-z0-9_-]*)/g)) {
      const cls = m[1]
      if (!cls) continue
      if (cls.startsWith('eb-') || cls.startsWith('ebook-') || coreClasses.has(cls) || STANDARD_NON_CORE_CLASSES.has(cls)) continue
      classes.add(cls)
    }
    for (const m of strippedRules.matchAll(privateDataAttr)) {
      if (m[1]) dataAttrs.add(m[1])
    }
  }

  return { classes, dataAttrs }
}

/** The books Core must not know: the folders of src/volumes/ and the class prefixes of series-conformance.json. */

/** `<series>/<volume>` with or without `:<custom type>`, and `<series>/` alone: Core that asks which series a key belongs to knows a book. */

function volumeLiteralRe(series: readonly string[]): RegExp {
  if (series.length === 0) return NEVER_MATCHES
  return new RegExp(`(?<![\\w/.-])(?:${series.map(escapeForRegExp).join('|')})/(?:[a-z0-9][a-z0-9-]*(?::[a-z0-9-]+)?)?(?![\\w-])`, 'g')
}

/** A name a series owns: its class `sj-x`, its attribute `data-sj-x`, its token `--sj-x`. `rounded-tr-lg` is not one. */
function privatePrefixRe(prefixes: readonly string[]): RegExp {
  if (prefixes.length === 0) return NEVER_MATCHES
  return new RegExp(`(?<![a-zA-Z0-9_-])(?:--|data-)?(?:${prefixes.map(escapeForRegExp).join('|')})[a-z0-9_-]+(?![a-zA-Z0-9_-])`, 'g')
}

const NAME_RUN = /[a-zA-Z0-9_-]+/g

/**
 * Finds the private names of the books in a line: a name counts when it stands alone, with no letter, digit, `_` or `-` on
 * either side. Names are made of those characters, so each one is a whole run of them, and a run is looked up in a set. A name
 * with any other character (none is produced today) falls back to one expression that tries every name.
 */
function privateNamesOf(tokens: { classes: ReadonlySet<string>; dataAttrs: ReadonlySet<string> }): (line: string) => string[] {
  const all = [...tokens.classes, ...tokens.dataAttrs]
  if (all.length === 0) return () => []
  if (all.every((name) => /^[a-zA-Z0-9_-]+$/.test(name))) {
    const known = new Set(all)
    return (line) => (line.match(NAME_RUN) ?? []).filter((run) => known.has(run))
  }
  const pattern = all.sort((a, b) => b.length - a.length).map(escapeForRegExp)
  const anyName = new RegExp(`(?<![a-zA-Z0-9_-])(${pattern.join('|')})(?![a-zA-Z0-9_-])`, 'g')
  return (line) => [...line.matchAll(anyName)].map((match) => match[1]!)
}

export function checkCorePrivateTokens(
  relPath: string,
  content: string,
  tokens: { classes: ReadonlySet<string>; dataAttrs: ReadonlySet<string> },
  books: KnownBooks,
): string[] {
  const violations: string[] = []
  const volumeLiteral = volumeLiteralRe(books.series)
  const privatePrefix = privatePrefixRe(books.prefixes)
  const lines = content.split(/\r?\n/)
  const names = privateNamesOf(tokens)

  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return
    const matchedOnLine = new Set<string>()
    for (const name of names(line)) {
      matchedOnLine.add(name)
      violations.push(`${relPath}:${String(idx + 1)}: private token "${name}"`)
    }
    for (const m of line.matchAll(privatePrefix)) {
      if (m[0] && !matchedOnLine.has(m[0])) {
        violations.push(`${relPath}:${String(idx + 1)}: private token "${m[0]}"`)
      }
    }
    for (const m of line.matchAll(volumeLiteral)) {
      violations.push(`${relPath}:${String(idx + 1)}: ${m[0].endsWith('/') ? 'series' : 'volume'} literal "${m[0]}"`)
    }
  })

  return violations
}

const APPEARANCE_EQUALITY_OPS = new Set([
  'EqualsEqualsEqualsToken',
  'ExclamationEqualsEqualsToken',
  'EqualsEqualsToken',
  'ExclamationEqualsToken',
])

export function checkAppearanceInterpretationAst(
  repoRoot: string,
  relPath: string,
  sourceText: string,
  options?: { allowedStringValues?: ReadonlySet<string> },
): string[] {
  const ts = loadTs(repoRoot)
  const sf = ts.createSourceFile(
    relPath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    relPath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const allowedValues = options?.allowedStringValues
  const aliases = new Set<string>(['appearance'])
  const violations: string[] = []

  const lineOf = (node: TsNode): number => (sf.getLineAndCharacterOfPosition?.(node.getStart(sf)).line ?? 0) + 1

  const isBracketAppearance = (node: TsNode): boolean =>
    ts.isElementAccessExpression(node) &&
    ts.isStringLiteral(node.argumentExpression) &&
    node.argumentExpression.text === 'appearance'

  const isDirectAppearanceExpr = (node: TsNode): boolean => {
    if (ts.isIdentifier(node)) return aliases.has(node.text)
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'appearance') return true
    if (isBracketAppearance(node)) return true
    return false
  }

  const propKeyName = (propName: TsNode): string => {
    if (ts.isIdentifier(propName)) return propName.text
    if (ts.isStringLiteral(propName)) return propName.text
    return propName.getText(sf).replace(/^\[['"]|['"]\]$/g, '')
  }

  const collectAliases = (node: TsNode) => {
    if (ts.isBindingElement(node)) {
      const key = node.propertyName ? propKeyName(node.propertyName) : ts.isIdentifier(node.name) ? node.name.text : ''
      if (key === 'appearance' && ts.isIdentifier(node.name)) {
        aliases.add(node.name.text)
      }
    }
    if (ts.isVariableDeclaration(node) && node.initializer !== undefined && ts.isIdentifier(node.name)) {
      if (isDirectAppearanceExpr(node.initializer)) {
        aliases.add(node.name.text)
      }
    }
    ts.forEachChild(node, collectAliases)
  }
  collectAliases(sf)

  const equalityOpKinds = new Set([...APPEARANCE_EQUALITY_OPS].map((name) => ts.SyntaxKind[name]))

  const isTypePosition = (node: TsNode): boolean => {
    for (let cur: TsNode | undefined = node.parent; cur !== undefined; cur = cur.parent) {
      const k = cur.kind
      if (
        k === ts.SyntaxKind.TypeReference ||
        k === ts.SyntaxKind.TypeLiteral ||
        k === ts.SyntaxKind.InterfaceDeclaration ||
        k === ts.SyntaxKind.TypeAliasDeclaration ||
        k === ts.SyntaxKind.PropertySignature ||
        k === ts.SyntaxKind.Parameter && (cur as unknown as { type?: TsNode }).type === node
      ) {
        return true
      }
    }
    return false
  }

  const isDeclarationOrNonValueIdentifier = (node: TsNode): boolean => {
    const p = node.parent
    if (!p) return true
    if (ts.isPropertyAccessExpression(p) && p.name === node) return true
    if (ts.isPropertyAssignment(p) && p.name === node) return true
    if (ts.isPropertySignature(p) && p.name === node) return true
    if (ts.isJsxAttribute(p) && p.name === node) return true
    if (ts.isVariableDeclaration(p) && p.name === node) return true
    if (ts.isParameter(p) && p.name === node) return true
    if (ts.isBindingElement(p) && (p.name === node || p.propertyName === node)) return true
    if (p.kind === ts.SyntaxKind.ImportSpecifier || p.kind === ts.SyntaxKind.ExportSpecifier) return true
    return isTypePosition(node)
  }

  const isAllowedUsage = (expr: TsNode): boolean => {
    let cur = expr
    while (cur.parent && ts.isParenthesizedExpression(cur.parent)) {
      cur = cur.parent
    }
    const p = cur.parent
    if (!p) return false
    if (ts.isJsxExpression(p) && p.expression === cur && p.parent && ts.isJsxAttribute(p.parent)) {
      return true
    }
    if (ts.isPropertyAssignment(p) && p.initializer === cur) return true
    if (ts.isShorthandPropertyAssignment(p) && p.name === cur) return true
    if (ts.isVariableDeclaration(p) && p.initializer === cur && ts.isIdentifier(p.name)) return true
    if (ts.isBinaryExpression(p) && equalityOpKinds.has(p.operatorToken.kind)) {
      const other = p.left === cur ? p.right : p.left
      if (ts.isIdentifier(other) && other.text === 'undefined') return true
      if (allowedValues !== undefined && ts.isStringLiteral(other) && allowedValues.has(other.text)) return true
    }
    return false
  }

  const visit = (node: TsNode) => {
    if (isBracketAppearance(node)) {
      violations.push(`${relPath}:${String(lineOf(node))}: bracket-accesses appearance in "${node.getText(sf)}"`)
      return
    }
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'appearance') {
      if (!isAllowedUsage(node)) {
        violations.push(`${relPath}:${String(lineOf(node))}: interprets appearance in "${node.parent?.getText(sf) ?? node.getText(sf)}"`)
      }
      return
    }
    if (ts.isIdentifier(node) && aliases.has(node.text) && !isDeclarationOrNonValueIdentifier(node)) {
      if (!isAllowedUsage(node)) {
        violations.push(`${relPath}:${String(lineOf(node))}: interprets appearance in "${node.parent?.getText(sf) ?? node.getText(sf)}"`)
      }
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  return violations
}

const DISGUISED_BOOLEAN_PAIRS = new Set([
  'false|true',
  'no|yes',
  'off|on',
  'disabled|enabled',
])

export function checkStrategyBooleanMembersAst(repoRoot: string, relPath: string, sourceText: string): string[] {
  const ts = loadTs(repoRoot)
  const sf = ts.createSourceFile(
    relPath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    relPath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const violations: string[] = []
  const booleanTypeAliases = new Set<string>()

  const isBooleanType = (typeNode: TsNode | undefined): boolean => {
    if (typeNode === undefined) return false
    if (typeNode.kind === ts.SyntaxKind.BooleanKeyword) return true
    if (ts.isTypeReferenceNode(typeNode) && ts.isIdentifier(typeNode.typeName)) {
      if (booleanTypeAliases.has(typeNode.typeName.text)) return true
    }
    if (ts.isLiteralTypeNode(typeNode)) {
      return typeNode.literal.kind === ts.SyntaxKind.TrueKeyword || typeNode.literal.kind === ts.SyntaxKind.FalseKeyword
    }
    if (ts.isUnionTypeNode(typeNode)) {
      if (typeNode.types.some((member) => isBooleanType(member))) return true
      const stringLiterals = typeNode.types
        .filter((member) => ts.isLiteralTypeNode(member) && ts.isStringLiteral(member.literal))
        .map((member) => ((member as TsNode & { literal: TsNode & { text: string } }).literal.text).toLowerCase())
      if (stringLiterals.length === 2 && stringLiterals.length === typeNode.types.length) {
        const key = [...stringLiterals].sort().join('|')
        if (DISGUISED_BOOLEAN_PAIRS.has(key)) return true
      }
    }
    return false
  }

  const collectBooleanAliases = (node: TsNode) => {
    if (ts.isTypeAliasDeclaration(node) && isBooleanType(node.type)) {
      booleanTypeAliases.add(node.name.text)
    }
    ts.forEachChild(node, collectBooleanAliases)
  }
  collectBooleanAliases(sf)

  const isGuardedStrategyTypeName = (name: string): boolean =>
    name.endsWith('Strategy') || (relPath.includes('/strategies/') && name.endsWith('Options'))

  const checkMembers = (ownerName: string, members: readonly TsNode[]) => {
    for (const member of members) {
      if (ts.isPropertySignature(member) && isBooleanType(member.type)) {
        const line = (sf.getLineAndCharacterOfPosition?.(member.getStart(sf)).line ?? 0) + 1
        violations.push(`${relPath}:${String(line)}: ${ownerName}.${member.name.getText(sf)} has boolean type`)
      }
    }
  }

  const visit = (node: TsNode) => {
    if (ts.isInterfaceDeclaration(node) && isGuardedStrategyTypeName(node.name.text)) {
      checkMembers(node.name.text, node.members)
    } else if (ts.isTypeAliasDeclaration(node) && isGuardedStrategyTypeName(node.name.text) && ts.isTypeLiteralNode(node.type)) {
      checkMembers(node.name.text, node.type.members)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return violations
}

const LAYOUT_CHILD_TAG_RE = /(?:(?:\.eb-[a-z0-9_-]+|\[data-[a-z0-9_-]+(?:=[^\]]*)?\])\s*>\s*(?:div|span|p)\b)/i
const DESCENDANT_LAYOUT_HACK_RE = /(?:\.eb-[a-z0-9_-]+|\[data-block-kind[^\]]*\])\s+(?:div|span|p):(?:first-child|last-child|nth-child|nth-of-type)/i
const POSITIONAL_DIRECT_CHILD_RE = />\s*:(?:nth-child|first-child|last-child)\b/i
const HAS_LAYOUT_TAG_RE = /:has\(\s*(?:>\s*)?(?:div|span|p)\b/i

export function checkBookCssDomCoupling(relPath: string, css: string): string[] {
  const rules = parseCssRules(css)
  const violations: string[] = []
  for (const rule of rules) {
    const sel = rule.selector.replace(/\s+/g, ' ').trim()
    if (HAS_LAYOUT_TAG_RE.test(sel)) {
      violations.push(`${relPath}: forbidden :has() layout-tag selector "${sel}"`)
    }
    if (LAYOUT_CHILD_TAG_RE.test(sel)) {
      violations.push(`${relPath}: DOM-coupled child tag selector "${sel}"`)
    }
    if (DESCENDANT_LAYOUT_HACK_RE.test(sel)) {
      violations.push(`${relPath}: DOM-coupled descendant tag selector "${sel}"`)
    }
    if (POSITIONAL_DIRECT_CHILD_RE.test(sel)) {
      violations.push(`${relPath}: positional direct-child selector "${sel}"`)
    }
  }
  return violations
}

export function checkSeriesNoChildPropsAccessAst(repoRoot: string, relPath: string, sourceText: string): string[] {
  const ts = loadTs(repoRoot)
  const sf = ts.createSourceFile(
    relPath,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
    relPath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const violations: string[] = []
  const lineOf = (node: TsNode): number => (sf.getLineAndCharacterOfPosition?.(node.getStart(sf)).line ?? 0) + 1
  const CHILDREN_METHODS = new Set(['toArray', 'map', 'forEach', 'only', 'count'])

  const visit = (node: TsNode) => {
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'props') {
      violations.push(`${relPath}:${String(lineOf(node))}: reads ".props" on child element "${node.getText(sf)}"`)
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const target = node.expression.expression
      const method = node.expression.name.text
      const isChildrenObj =
        (ts.isIdentifier(target) && target.text === 'Children') ||
        (ts.isPropertyAccessExpression(target) && target.name.text === 'Children')
      if (isChildrenObj && CHILDREN_METHODS.has(method)) {
        violations.push(`${relPath}:${String(lineOf(node))}: inspects React children via Children.${method}()`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return violations
}

export function extractSpecifiers(source: string): Array<{ specifier: string; dynamic: boolean }> {
  const results: Array<{ specifier: string; dynamic: boolean }> = []
  const staticRe = /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g
  for (const match of source.matchAll(staticRe)) {
    const spec = match[1]
    if (spec !== undefined) results.push({ specifier: spec, dynamic: false })
  }
  const dynamicRe = /\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g
  for (const match of source.matchAll(dynamicRe)) {
    const spec = match[1]
    if (spec !== undefined) results.push({ specifier: spec, dynamic: true })
  }
  return results
}

/**
 * Imports the boundary checks cannot follow, which would let a file reach across Core, a series or a volume unseen:
 * an import() whose target is not one plain string, import.meta.glob, a relative import that names a folder or leaves the
 * extension out (the bundler would look for the file itself), and in CSS an @import of anything but a file of its own folder.
 */
export function checkImportsCanBeFollowed(relPath: string, source: string): string[] {
  if (relPath.endsWith('.css')) {
    return [...source.replace(/\/\*[\s\S]*?\*\//g, ' ').matchAll(/@import\s+([^;]+);/g)]
      .map((match) => match[1]!.trim())
      .filter((target) => !/^(['"])\.\/[\w.-]+\.css\1$/.test(target))
      .map((target) => `${relPath}: has @import ${target}; a stylesheet imports only files of its own folder (@import './name.css')`)
  }
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, ' ')
  const violations: string[] = []
  if (/(?<![.\w$])import\s*\(\s*(?!(['"])[^'"\n]*\1\s*\))/.test(code)) violations.push(`${relPath}: has an import() whose target is not one plain string; the guards follow only the imports they can read`)
  if (/\bimport\.meta\.glob\b/.test(code)) violations.push(`${relPath}: uses import.meta.glob; the guards follow only the imports they can read`)
  for (const { specifier } of extractSpecifiers(code)) {
    if (!specifier.startsWith('.') || /[^/]\.[A-Za-z0-9]+(?:\?[\w=&-]+)?$/.test(specifier)) continue
    violations.push(`${relPath}: imports "${specifier}", which names no file; write the file with its extension ("./x/index.ts"), the guards follow only the imports they can read`)
  }
  return violations
}
