#!/usr/bin/env node
// No comments in apps/web/src (owner 2026-12-11, ADR 0010): this tool removes them, and check-ui runs its check in `pnpm lint`.
//   node scripts/strip-comments.mjs --check    lists file:line of every comment left, exit 1 when there is one
//   node scripts/strip-comments.mjs --write    removes them (whole-line comments with their line, end-of-line ones with the space before)
// Scope: every .ts, .tsx and .css under apps/web/src, tests and components/ui included; generated files are skipped. Comments that do something
// (KEEP) stay. TS/TSX comments are found with TypeScript's own scanner on the parsed file (never a regex: a URL, a string, a template or a regex
// literal holds "//" and "/*"), and cut out of the text (never printed again: a printer would reformat the whole file). CSS: a small state machine
// that skips strings.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const SCOPE = 'apps/web/src'
// TypeScript 7 (the `typescript` package) is the native compiler and has no JS API; apps/web declares @typescript/typescript6 for tools that need it.
const ts = createRequire(join(ROOT, 'apps/web/package.json'))('@typescript/typescript6')

/** Comments that do something for a tool: they stay wherever they are. */
export const KEEP = [
  /^\/\/\/\s*<reference\b/,
  /\beslint-(?:disable|enable)\b/,
  /\boxlint-(?:disable|enable)\b/,
  /@ts-(?:expect-error|ignore|nocheck|check)\b/,
  /@vitest-environment\b/,
  /@vite-ignore\b/,
  /\bwebpackChunkName\b/,
  /[#@]__PURE__/,
  /[#@]__NO_SIDE_EFFECTS__/,
  /@jsxImportSource\b/,
]
const kept = (text) => KEEP.some((pattern) => pattern.test(text))

/** A file another tool writes: its name says so (*.gen.ts) or its head does. */
export function isGenerated(path, text) {
  if (/\.gen\.[cm]?[jt]sx?$/.test(path)) return true
  return /auto-?generated|automatically generated|@generated|do not edit/i.test(text.slice(0, 400))
}

const kindOf = (text) => (text.startsWith('//') ? 'line' : text.startsWith('/**') && text !== '/**/' ? 'jsdoc' : 'block')

/** TS/TSX: [{ start, end, text, kind }] of every comment, and the spans of JSX expressions that hold only comments (kind 'jsx'). */
function scriptComments(text, file) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const found = new Map()
  const jsxText = []
  const jsxOnlyComments = []
  const add = (ranges) => {
    for (const range of ranges ?? []) if (!found.has(range.pos)) found.set(range.pos, { start: range.pos, end: range.end })
  }
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText) {
      jsxText.push([node.pos, node.end])
      return
    }
    if (node.kind === ts.SyntaxKind.JsxExpression && node.expression === undefined) jsxOnlyComments.push([node.getStart(source), node.end])
    add(ts.getLeadingCommentRanges(text, node.pos))
    add(ts.getTrailingCommentRanges(text, node.end))
    for (const child of node.getChildren(source)) visit(child)
  }
  visit(source)
  // Text inside JSX is not trivia: "https://…" written between tags is text, whatever a range scan from a neighbour says.
  const inJsxText = ({ start, end }) => jsxText.some(([from, to]) => start < to && end > from)
  const comments = [...found.values()].filter((range) => !inJsxText(range)).map((range) => ({ ...range, text: text.slice(range.start, range.end) }))
  for (const comment of comments) comment.kind = kindOf(comment.text)
  // `{/* … */}`: the braces go with the comment, unless a comment in it is one that stays.
  const jsx = jsxOnlyComments
    .map(([start, end]) => ({ start, end, inner: comments.filter((comment) => comment.start >= start && comment.end <= end) }))
    .filter(({ inner }) => inner.length > 0 && inner.every((comment) => !kept(comment.text)))
  const swallowed = new Set(jsx.flatMap(({ inner }) => inner))
  return [...comments.filter((comment) => !swallowed.has(comment)), ...jsx.map(({ start, end, inner }) => ({ start, end, text: inner.map((comment) => comment.text).join(' '), kind: 'jsx' }))].sort((a, b) => a.start - b.start)
}

/** CSS: [{ start, end, text, kind }] of every comment outside a string. */
function cssComments(text) {
  const out = []
  let quote = null
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quote !== null) {
      if (char === '\\') index += 1
      else if (char === quote) quote = null
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      continue
    }
    if (char === '/' && text[index + 1] === '*') {
      const close = text.indexOf('*/', index + 2)
      const end = close === -1 ? text.length : close + 2
      out.push({ start: index, end, text: text.slice(index, end), kind: 'css' })
      index = end - 1
    }
  }
  return out
}

/** Every comment of a file, each with its 1-based line and whether it stays. */
export function findComments(text, file) {
  const comments = file.endsWith('.css') ? cssComments(text) : scriptComments(text, file)
  const lineOf = (offset) => text.slice(0, offset).split('\n').length
  return comments.map((comment) => ({ ...comment, line: lineOf(comment.start), keep: kept(comment.text) }))
}

const isBlank = (line) => line.trim() === ''

/**
 * The span to cut for a group of comments [start, end): a whole-line group takes its lines (and one blank line when two would meet); an
 * end-of-line group takes the spaces before it; one in the middle of a line takes one of the spaces around it.
 */
function cutSpan(text, start, end) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1
  const newline = text.indexOf('\n', end)
  const lineEnd = newline === -1 ? text.length : newline
  const before = text.slice(lineStart, start)
  const after = text.slice(end, lineEnd)
  if (isBlank(before) && isBlank(after)) {
    let from = lineStart
    let to = newline === -1 ? text.length : newline + 1
    const prevStart = text.lastIndexOf('\n', from - 2) + 1
    const prevLine = from === 0 ? null : text.slice(prevStart, from - 1)
    const nextEnd = text.indexOf('\n', to)
    const nextLine = to >= text.length ? null : text.slice(to, nextEnd === -1 ? text.length : nextEnd)
    const opens = prevLine === null || /[{([>]\s*$/.test(prevLine)
    const closes = nextLine === null || /^\s*(?:[})\]]|<\/)/.test(nextLine)
    if (nextLine !== null && isBlank(nextLine) && (opens || (prevLine !== null && isBlank(prevLine)))) to = nextEnd === -1 ? text.length : nextEnd + 1
    else if (prevLine !== null && isBlank(prevLine) && closes) from = prevStart
    return [from, to]
  }
  if (isBlank(after)) {
    let from = start
    while (from > lineStart && /[ \t]/.test(text[from - 1])) from -= 1
    return [from, end]
  }
  if (/[ \t]/.test(text[start - 1] ?? '') && /^[)\]},;>]/.test(text[end] ?? '')) {
    let from = start
    while (from > lineStart && /[ \t]/.test(text[from - 1])) from -= 1
    return [from, end]
  }
  if (text[start - 1] === ' ' && text[end] === ' ') return [start, end + 1]
  if (/[({[]/.test(text[start - 1] ?? '') && text[end] === ' ') return [start, end + 1]
  return [start, end]
}

/** The file without its comments: { text, removed, kept }. Comments next to each other (only whitespace between) go as one group. */
export function stripComments(text, file) {
  const comments = findComments(text, file)
  const removed = comments.filter((comment) => !comment.keep)
  const groups = []
  for (const comment of removed) {
    const last = groups.at(-1)
    if (last !== undefined && /^\s*$/.test(text.slice(last.end, comment.start)) && !comments.some((other) => other.keep && other.start >= last.end && other.end <= comment.start)) last.end = comment.end
    else groups.push({ start: comment.start, end: comment.end })
  }
  let out = text
  for (const group of groups.reverse()) {
    const [from, to] = cutSpan(out, group.start, group.end)
    out = out.slice(0, from) + out.slice(to)
  }
  return { text: out, removed, kept: comments.filter((comment) => comment.keep) }
}

/**
 * The syntax of a TS/TSX file without its trivia: every node and token kind, the text of every identifier and literal, and JSX text that is not
 * only whitespace (React drops whitespace that holds a line break). Two files with the same signature compile to the same code.
 */
function syntaxSignature(text, file) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const out = []
  const visit = (node) => {
    if (node.kind === ts.SyntaxKind.JsxText) {
      if (!node.containsOnlyTriviaWhiteSpaces) out.push(`text:${node.text.replace(/\s*\n\s*/g, ' ').trim()}`)
      return
    }
    // `{/* … */}` renders nothing: an empty JSX expression is no code.
    if (node.kind === ts.SyntaxKind.JsxExpression && node.expression === undefined) return
    // The parser hangs a JSDoc block on the node after it as a child: it is the comment, not code.
    if (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode) return
    const children = node.getChildren(source)
    out.push(children.length === 0 ? `${node.kind}:${node.getText(source)}` : String(node.kind))
    for (const child of children) visit(child)
  }
  visit(source)
  return out.join('\n')
}

/** Whether cutting the comments left the code as it was (the --write safety net). CSS has none here: the bundle comparison covers it. */
export function sameSyntax(before, after, file) {
  if (file.endsWith('.css')) return true
  return syntaxSignature(before, file) === syntaxSignature(after, file)
}

/** Every .ts, .tsx and .css of the scope that is not generated, as repo-relative paths. */
export function scopeFiles(root = ROOT) {
  const out = []
  const walk = (dir) => {
    for (const name of readdirSync(join(root, dir))) {
      const path = `${dir}/${name}`
      if (statSync(join(root, path)).isDirectory()) walk(path)
      else if (/\.(?:tsx?|css)$/.test(name) && !/\.d\.ts$/.test(name)) out.push(path)
    }
  }
  walk(SCOPE)
  return out.filter((path) => !isGenerated(path, readFileSync(join(root, path), 'utf8'))).sort()
}

/** check-ui and --check: [{ path, line, text }] of every comment that should not be there. */
export function commentViolations(paths = scopeFiles(), root = ROOT) {
  return paths.flatMap((path) => findComments(readFileSync(join(root, path), 'utf8'), path).filter((comment) => !comment.keep).map(({ line, text }) => ({ path, line, text: text.split('\n')[0].slice(0, 80) })))
}

function main(argv) {
  const write = argv.includes('--write')
  if (!write && !argv.includes('--check')) {
    console.error('usage: node scripts/strip-comments.mjs --check | --write')
    return 2
  }
  const paths = scopeFiles()
  if (!write) {
    const found = commentViolations(paths)
    for (const { path, line, text } of found) console.log(`${path}:${line}  ${text}`)
    console.log(`strip-comments: ${found.length} comment(s) in ${new Set(found.map((entry) => entry.path)).size} file(s) of ${paths.length}`)
    return found.length > 0 ? 1 : 0
  }
  const byKind = {}
  const keptBy = {}
  let files = 0
  const refused = []
  for (const path of paths) {
    const text = readFileSync(join(ROOT, path), 'utf8')
    const result = stripComments(text, path)
    for (const comment of result.removed) byKind[comment.kind] = (byKind[comment.kind] ?? 0) + 1
    for (const comment of result.kept) {
      const rule = KEEP.find((pattern) => pattern.test(comment.text))
      keptBy[String(rule)] = (keptBy[String(rule)] ?? 0) + 1
    }
    if (result.text === text) continue
    if (!sameSyntax(text, result.text, path)) {
      refused.push(path)
      continue
    }
    writeFileSync(join(ROOT, path), result.text)
    files += 1
  }
  console.log(`strip-comments: ${Object.values(byKind).reduce((a, b) => a + b, 0)} comment(s) removed from ${files} file(s) of ${paths.length}: ${JSON.stringify(byKind)}`)
  console.log(`kept: ${JSON.stringify(keptBy)}`)
  for (const path of refused) console.error(`${path}: not written, the syntax tree changed (a comment was not cut cleanly)`)
  return refused.length > 0 ? 1 : 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)))
