import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative, sep } from 'node:path'

interface TsApi {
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
  isObjectBindingPattern(node: TsNode): node is TsNode & { readonly elements: readonly (TsNode & { readonly propertyName?: TsNode; readonly name: TsNode })[] }
  isInterfaceDeclaration(node: TsNode): node is TsNode & { readonly name: TsNode & { readonly text: string }; readonly members: readonly TsNode[] }
  isPropertySignature(node: TsNode): node is TsNode & { readonly name: TsNode; readonly type?: TsNode }
  isUnionTypeNode(node: TsNode): node is TsNode & { readonly types: readonly TsNode[] }
  isLiteralTypeNode(node: TsNode): node is TsNode & { readonly literal: TsNode }
  isIfStatement(node: TsNode): node is TsNode & { readonly expression: TsNode }
  isConditionalExpression(node: TsNode): node is TsNode & { readonly condition: TsNode }
  isStringLiteral(node: TsNode): node is TsNode & { readonly text: string }
}

interface TsNode {
  readonly kind: number
  readonly pos: number
  readonly end: number
  getStart(sourceFile?: TsNode): number
  getText(sourceFile?: TsNode): string
  getLineAndCharacterOfPosition?(pos: number): { readonly line: number; readonly character: number }
}

let cachedTs: TsApi | null = null

function loadTs(repoRoot: string): TsApi {
  if (cachedTs !== null) return cachedTs
  const req = createRequire(join(repoRoot, 'apps/web/package.json'))
  cachedTs = req('@typescript/typescript6') as TsApi
  return cachedTs
}

function toPosix(p: string): string {
  return p.split(sep).join('/')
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

export function collectPrivateStyleTokens(
  coreCssContents: readonly string[],
  bookCssContents: readonly string[],
): { classes: Set<string>; dataAttrs: Set<string> } {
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
    for (const m of strippedRules.matchAll(/\[(data-(?:kgiu|tr|kg|topik)-[a-z0-9_-]*)/g)) {
      if (m[1]) dataAttrs.add(m[1])
    }
  }

  return { classes, dataAttrs }
}

const VOLUME_TEMPLATE_LITERAL_RE = /\b(?:topik\/topik-2-recipe(?::[a-z0-9-]+)?|korean-grammar-in-use\/[a-z-]+|korean-general\/book-\d)\b/g
const PRIVATE_SERIES_PREFIX_RE = /(?<![a-zA-Z0-9_-])(?:kgiu-[a-z0-9_-]+)(?![a-zA-Z0-9_-])/g

export function checkCorePrivateTokens(
  relPath: string,
  content: string,
  tokens: { classes: ReadonlySet<string>; dataAttrs: ReadonlySet<string> },
): string[] {
  const violations: string[] = []
  const lines = content.split(/\r?\n/)
  const tokenPattern = [...tokens.classes, ...tokens.dataAttrs]
    .sort((a, b) => b.length - a.length)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const tokenRe = tokenPattern.length > 0 ? new RegExp(`(?<![a-zA-Z0-9_-])(${tokenPattern.join('|')})(?![a-zA-Z0-9_-])`, 'g') : null

  lines.forEach((line, idx) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return
    const matchedOnLine = new Set<string>()
    if (tokenRe !== null) {
      for (const m of line.matchAll(tokenRe)) {
        if (m[1]) {
          matchedOnLine.add(m[1])
          violations.push(`${relPath}:${String(idx + 1)}: private token "${m[1]}"`)
        }
      }
    }
    for (const m of line.matchAll(PRIVATE_SERIES_PREFIX_RE)) {
      if (m[0] && !matchedOnLine.has(m[0])) {
        violations.push(`${relPath}:${String(idx + 1)}: private token "${m[0]}"`)
      }
    }
    for (const m of line.matchAll(VOLUME_TEMPLATE_LITERAL_RE)) {
      violations.push(`${relPath}:${String(idx + 1)}: volume literal "${m[0]}"`)
    }
  })

  return violations
}

const APPEARANCE_CHECK_METHODS = new Set([
  'includes',
  'startsWith',
  'endsWith',
  'match',
  'has',
  'test',
  'exec',
  'get',
  'localeCompare',
])

const APPEARANCE_BINARY_OPS = new Set([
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

  const isAppearanceExpr = (node: TsNode): boolean => {
    if (ts.isIdentifier(node)) return aliases.has(node.text)
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'appearance') return true
    return false
  }

  const lineOf = (node: TsNode): number => {
    const pos = node.getStart(sf)
    return (sf.getLineAndCharacterOfPosition?.(pos).line ?? 0) + 1
  }

  const collectAliases = (node: TsNode) => {
    if (ts.isVariableDeclaration(node) && node.initializer !== undefined) {
      if (ts.isIdentifier(node.name) && isAppearanceExpr(node.initializer)) {
        aliases.add(node.name.text)
      }
      if (ts.isObjectBindingPattern(node.name)) {
        for (const el of node.name.elements) {
          const propName = el.propertyName ? el.propertyName.getText(sf) : ts.isIdentifier(el.name) ? el.name.text : ''
          if (propName === 'appearance' && ts.isIdentifier(el.name)) {
            aliases.add(el.name.text)
          }
        }
      }
    }
    ts.forEachChild(node, collectAliases)
  }
  collectAliases(sf)

  const binaryOpKinds = new Set([...APPEARANCE_BINARY_OPS].map((name) => ts.SyntaxKind[name]))

  const visit = (node: TsNode) => {
    if (ts.isBinaryExpression(node) && binaryOpKinds.has(node.operatorToken.kind)) {
      const leftIsApp = isAppearanceExpr(node.left)
      const rightIsApp = isAppearanceExpr(node.right)
      if (leftIsApp || rightIsApp) {
        const other = leftIsApp ? node.right : node.left
        const allowed = allowedValues !== undefined && ts.isStringLiteral(other) && allowedValues.has(other.text)
        if (!allowed) {
          violations.push(`${relPath}:${String(lineOf(node))}: reads appearance in "${node.getText(sf)}"`)
        }
      }
    } else if (ts.isSwitchStatement(node) && isAppearanceExpr(node.expression)) {
      violations.push(`${relPath}:${String(lineOf(node))}: switches on appearance`)
    } else if (ts.isCallExpression(node)) {
      if (ts.isPropertyAccessExpression(node.expression)) {
        const method = node.expression.name.text
        if (APPEARANCE_CHECK_METHODS.has(method)) {
          if (isAppearanceExpr(node.expression.expression) || node.arguments.some(isAppearanceExpr)) {
            violations.push(`${relPath}:${String(lineOf(node))}: tests appearance via .${method}()`)
          }
        }
      }
    } else if (ts.isElementAccessExpression(node) && isAppearanceExpr(node.argumentExpression)) {
      violations.push(`${relPath}:${String(lineOf(node))}: indexes lookup table by appearance`)
    } else if (ts.isIfStatement(node) && isAppearanceExpr(node.expression)) {
      violations.push(`${relPath}:${String(lineOf(node))}: branches on appearance truthiness`)
    } else if (ts.isConditionalExpression(node) && isAppearanceExpr(node.condition)) {
      violations.push(`${relPath}:${String(lineOf(node))}: ternary branches on appearance`)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)

  return violations
}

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

  const isBooleanType = (typeNode: TsNode | undefined): boolean => {
    if (typeNode === undefined) return false
    if (typeNode.kind === ts.SyntaxKind.BooleanKeyword) return true
    if (ts.isLiteralTypeNode(typeNode)) {
      return typeNode.literal.kind === ts.SyntaxKind.TrueKeyword || typeNode.literal.kind === ts.SyntaxKind.FalseKeyword
    }
    if (ts.isUnionTypeNode(typeNode)) {
      return typeNode.types.some((member) => isBooleanType(member))
    }
    return false
  }

  const visit = (node: TsNode) => {
    if (ts.isInterfaceDeclaration(node) && node.name.text.endsWith('Strategy')) {
      for (const member of node.members) {
        if (ts.isPropertySignature(member) && isBooleanType(member.type)) {
          const line = (sf.getLineAndCharacterOfPosition?.(member.getStart(sf)).line ?? 0) + 1
          violations.push(`${relPath}:${String(line)}: ${node.name.text}.${member.name.getText(sf)} has boolean type`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return violations
}

const CSS_DOM_CHILD_HACK_RE = /(?:\.eb-[a-z0-9_-]+|\[data-block-kind[^\]]*\])\s*>\s*[a-z]/
const CSS_HAS_GT_DIV_RE = /:has\(\s*>\s*div/

export function checkBookCssDomCoupling(relPath: string, css: string): string[] {
  const clean = stripCssComments(css)
  const violations: string[] = []
  const lines = clean.split(/\r?\n/)
  lines.forEach((line, idx) => {
    if (CSS_HAS_GT_DIV_RE.test(line)) {
      violations.push(`${relPath}:${String(idx + 1)}: forbidden :has(> div...) selector`)
    }
    if (CSS_DOM_CHILD_HACK_RE.test(line)) {
      violations.push(`${relPath}:${String(idx + 1)}: DOM-coupled child tag selector "${line.trim()}"`)
    }
  })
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

export function countFileLines(filePath: string): number {
  return readFileSync(filePath, 'utf8').split(/\r?\n/).length
}

export function checkLineCountCap(relPath: string, lineCount: number, cap: number): string[] {
  return lineCount > cap ? [`${relPath}: ${String(lineCount)} lines > cap ${String(cap)}`] : []
}

export function formatRel(root: string, filePath: string): string {
  return toPosix(relative(root, filePath))
}
