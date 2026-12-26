#!/usr/bin/env node
// UI rule checker (DESIGN.md, ADR 0006, docs/architecture/shadcn-rules.md section 9), run by `pnpm lint` of apps/web. Each code rule reports the SC code of
// shadcn-rules; the rule files keep V4 to V6.
//   SC1   a file of components/ui imports @/features, @/l10n, the router, Supabase or PowerSync
//   SC10  a .css file under apps/web/src other than index.css and shared/styles/behaviour.css
//   SC16  `dark:` on a colour class
//   SC17  a hand-made control tag: <button, <input, <select, <textarea, <dialog, <table, <hr; a file input (type="file") outside shared/ui/file-field.tsx;
//         data-hit="inline" (no touch layer) outside features/stories/ui/reader-blocks.tsx; data-hangul-keyboard or data-key (keys held to 24 px, not
//         44, by verify:screen) outside shared/ui/hangul-keyboard.tsx
//   SC19  Radix API on Base UI: asChild, data-[state=, type="single", type="multiple"
//   SC20  <a href="/…"> for an in-app path, nativeButton={false}
//   SC21  isLoading or isPending on a <Button
//   SC22  colour, type, rounded-, shadow- in the className of a component of components/ui; h- on a control
//   SC23  hex, rgb(), oklch(), a ready-made Tailwind colour, white or black
//   SC24  text-xs…text-9xl, font-thin…font-black, tracking-, leading- without text-scaled-; type-logo outside the logo
//   SC25  an arbitrary value `[…]` in a class, an important class (`!`), a style={{…}} with a colour or a length
//   SC26  a template literal with `${` in className
//   SC27  space-x-, space-y-; z- in features/*/ui
//   SC28  a …Content of Dialog, AlertDialog, Sheet, Drawer without its …Title; AvatarImage without AvatarFallback
//   SC29  an icon package other than lucide-react
//   SC31  sonner
//   SC35  a fixed English name in components/ui (aria-label="…", title="…", <span className="sr-only">…</span>)
//   SC45  bloom, blossom, petal (the flower motif, ADR 0007) in code or a display string, the old app name StudyBloom included
//   SC47  an object painted with another pillar than its own (OBJECT_PILLARS: a deck cover is vocab, a story cover story, a class ticket, class tile or date tile class, an exam
//         sheet exam; owner 2026-12-11, M24 P4, README:58), a variant= or tone= of another pillar in an object file, a screen handing one of FIXED_TONE_TAGS a tone,
//         or a constant array of two or more pillars taken by index (% NAME.length, NAME[i % 6], NAME.at(i % n); M24 review R1); read on every TS and TSX of apps/web/src outside tests
//   SC49  a comment in apps/web/src (.ts, .tsx, .css, tests included; generated files and comments that do something, KEEP of scripts/strip-comments.mjs,
//         left out): owner 2026-12-11, ADR 0010; `node scripts/strip-comments.mjs --write` removes them
//   SC50  a raised <SectionSurface> nested inside another raised <SectionSurface> in the same JSX tree (unless isolated inside [data-preview-frame])
//   V4    DESIGN.md over 120 lines, or .claude/skills/ui/ over 90 lines or with more than one file
//   V5    a skill folder in .claude/skills/ or .agents/skills/ outside ALLOWED_SKILLS
//   V6    AGENTS.md, CLAUDE.md, DESIGN.md, .claude/agents/* or the ui skill pointing at a file or skill that does not exist
//   Q1    a quantity message ("{a} trên {b}", "{n}%") missing from scripts/quantity-catalogue.mjs, a group of one object and one idea shown by more
//         than one quantity or placeholder name, or one label ("Đã thuộc") on two groups (M24 P2, scripts/quantity-keys.mjs). QUANTITY_GUARD 'block' (since 2026-12-11) fails;
//         'warn' prints and passes
// Scope of the code rules: the TSX (not tests) of features/*/ui, shared/ui and app; SC1 and SC35 read components/ui instead; SC29 and SC31 read every
// source file of apps/web/src; SC10 every .css file; SC45 the web source with its tests and e2e, the app shell files and the edge functions (inFlowerScope). Counts per file and rule are compared with apps/web/src/shared/styles/ui-baseline.json, which only
// shrinks: a count above it fails, and so does an entry above the count (run --shrink-baseline).
//   node scripts/check-ui.mjs                    check
//   node scripts/check-ui.mjs --shrink-baseline  lower the entries that went down; it never raises one
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, normalize, posix } from 'node:path'
import { fileURLToPath } from 'node:url'

import { problemCount, repoReport } from './quantity-keys.mjs'
import { commentViolations, findComments } from './strip-comments.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const WEB_SRC = 'apps/web/src'
const BASELINE_FILE = 'apps/web/src/shared/styles/ui-baseline.json'
const DESIGN_MAX_LINES = 120
const UI_SKILL_MAX_LINES = 90

/** Skill folders allowed besides the ones a package links in (listed in .claude/skills/.gitignore). A new skill is an owner decision: add it here. */
export const ALLOWED_SKILLS = {
  '.claude/skills': [
    'agent-browser', 'agent-team', 'baoyu-translate', 'codebase-design', 'database-conventions', 'defect-log', 'ebook-production', 'folder-architecture',
    'improve-codebase-architecture', 'refactoring-workflow', 'screen-registry', 'shadcn', 'supabase-postgres-best-practices', 'supabase-routine-conventions', 'tactile-clay-svg',
    'ui', 'vercel-composition-patterns', 'vercel-react-best-practices', 'wbs-update', 'webapp-testing',
  ],
  '.agents/skills': ['ebook-production', 'tactile-clay-svg', 'ui'],
}

/** One line per code rule, printed with a violation. */
export const RULES = {
  SC1: 'components/ui is CLI code: no import of @/features, @/l10n, the router, Supabase or PowerSync.',
  SC10: 'Tokens live in src/index.css; no other CSS file than index.css and shared/styles/behaviour.css.',
  SC16: 'Dark mode goes through tokens only: no `dark:` on a colour class.',
  SC17: 'Controls come from components/ui: no <button>, <input>, <select>, <textarea>, <dialog>, <table>/<thead>/<tbody>/<tfoot>/<tr>/<th>/<td>, <hr> by hand; a file picker is FileField of shared/ui (the browser\'s own "Choose File" is not in the app\'s language).',
  SC19: 'Base UI, not Radix: `render` instead of asChild, data-open: instead of data-[state=open]:, `multiple` instead of type="single|multiple".',
  SC20: 'An in-app link is a router Link (styled with buttonVariants when it looks like a button): no <a href="/…">, no nativeButton={false}.',
  SC21: 'Button has no isLoading or isPending: disable it and put <Spinner data-icon="inline-start" /> in it.',
  SC22: 'className on a component of components/ui is layout only: no colour, type, rounded-, shadow-, and no height on a control (use variant and size).',
  SC23: 'Colours come from tokens: no hex, rgb(), oklch(), ready-made Tailwind colour, white or black.',
  SC24: 'Text goes through type-* (text-scaled-* on a study card): no text-xs…9xl, font-thin…black, tracking-, leading- alone; type-logo only in the logo.',
  SC25: 'No arbitrary value [...] or important class (!) in a class, no style={{…}} with a colour or a length (a token or an @utility instead).',
  SC26: 'Conditional classes go through cn(): no template literal with ${…} in className.',
  SC27: 'Spacing with flex/grid gap: no space-x- or space-y-; no z- in features/*/ui.',
  SC28: 'A Dialog, AlertDialog, Sheet or Drawer content has its Title; an AvatarImage has its AvatarFallback.',
  SC29: 'Icons come from lucide-react only.',
  SC31: 'Toasts are the toast component of components/ui (toast.add), not sonner.',
  SC35: 'components/ui carries no fixed English name: aria-label, title and sr-only text come in as props from useT() of the app.',
  SC45: 'No flower motif (ADR 0007): no bloom, blossom or petal in code or display text, and the app is MemoX. Only the identifiers of ADR 0007 item 9 keep studybloom.',
  SC46: 'data-free-name marks a name a user typed: the element holds one data expression ({row.name}), never literal text or t() (verify:screen lets such a name wrap).',
  SC47: 'A pillar colour names its pillar (DESIGN.md): an object paints only its own (OBJECT_PILLARS: deck cover vocab, story cover story, class objects class, exam sheet exam), no screen picks their tone, and no list takes the pillars in turn by index.',
  SC48: 'A group of two action buttons or more is an ActionGroup of shared/ui (one row, or all stacked as wide as the group): no flex-wrap on it, which leaves a lone button on a second row on a phone (M24 P8).',
  SC49: 'No comment in apps/web/src (owner 2026-12-11, ADR 0010): the why goes to the defect log, docs/ or the commit message; only a comment that does something stays (KEEP of scripts/strip-comments.mjs). node scripts/strip-comments.mjs --write removes them.',
  SC50: 'No raised <SectionSurface> inside another raised <SectionSurface> (DESIGN.md rule 4: no box in box); use plain, outlined, flush dividers or spacing, unless isolated by data-preview-frame.',
}
const CODE_RULES = Object.keys(RULES)

const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose'
const COLOUR_UTILITY = 'bg|text|border|border-[xytrblse]|ring|ring-offset|fill|stroke|from|via|to|outline|decoration|divide|placeholder|caret|accent|shadow'
/** `text-` utilities that are not a colour or a size. */
const TEXT_NOT_COLOUR = /^text-(?:left|center|right|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|scaled-.+)$/
/** `border-`, `ring-`, `outline-` utilities that are a width or a style, not a colour. */
const EDGE_NOT_COLOUR = /^(?:border|ring|outline)(?:-[xytrblse])?(?:-(?:\d+|solid|dashed|dotted|double|none|hidden|collapse|separate|inset|offset-\d+))?$/
const BG_NOT_COLOUR = /^bg-(?:clip-.+|origin-.+|fixed|local|scroll|cover|contain|auto|center|top|bottom|left|right|no-repeat|repeat.*|none|linear-.+|radial|conic)$/
/** The controls whose height is set once in components/ui (SC22, SC32). */
const CONTROLS = new Set(['Button', 'Input', 'InputGroup', 'SelectTrigger', 'Toggle', 'ToggleGroupItem', 'TabsList', 'TabsTrigger', 'InputOTP', 'Textarea'])
const SIZE = 'xs|sm|base|lg|xl|[2-9]xl'
const WEIGHT = 'thin|extralight|light|normal|medium|semibold|bold|extrabold|black'
const LOGO_FILE = /(?:^|\/)shared\/ui\/brand\/|(?:^|\/)app\/dev\//

/** The source without comments: block comments, and line comments that start a line or follow a space (keeps https://). */
export function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[\s;{}(),])\/\/.*$/gm, '$1')
}

/** The string literals inside the balanced parentheses that follow each `name(` (cn, cva, …Variants). */
function literalsInCalls(code, names) {
  const out = []
  const start = new RegExp(`(?<![\\w.])(?:${names})\\(`, 'g')
  for (const match of code.matchAll(start)) {
    let depth = 1
    let index = match.index + match[0].length
    while (index < code.length && depth > 0) {
      const char = code[index]
      if (char === '"' || char === "'" || char === '`') {
        const end = code.indexOf(char, index + 1)
        if (end === -1) break
        out.push(code.slice(index + 1, end))
        index = end + 1
        continue
      }
      if (char === '(') depth += 1
      if (char === ')') depth -= 1
      index += 1
    }
  }
  return out
}

/** Every class string of a source: className="…", className={'…'} or {`…`}, and the literals of cn(), cva() and …Variants() calls. */
export function classStrings(code) {
  const strings = []
  for (const match of code.matchAll(/className=(?:"([^"]*)"|'([^']*)'|\{\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)\s*\})/g)) strings.push(match.slice(1).find((value) => value !== undefined) ?? '')
  strings.push(...literalsInCalls(code, 'cn|cva|[a-zA-Z]+Variants'))
  return strings
}

/** The classes of a class string, without their variants (hover:, md:, dark:, data-open:, group-…:). Returns [raw, base] pairs. */
function classesOf(text) {
  return text.split(/\s+/).filter(Boolean).map((raw) => [raw, raw.replace(/^(?:[^:\s[\]]+:|\[[^\]]*\]:)+/, '').replace(/^!|!$/g, '')])
}

function isColourClass(base) {
  if (new RegExp(`^(?:${COLOUR_UTILITY})-(?:(?:${PALETTE})-(?:50|[1-9]00|950)|black|white)(?:/\\d+)?$`).test(base)) return true
  if (base.startsWith('text-')) return !TEXT_NOT_COLOUR.test(base) && !new RegExp(`^text-(?:${SIZE})$`).test(base)
  if (base.startsWith('bg-')) return !BG_NOT_COLOUR.test(base)
  if (/^(?:border|ring|outline)(?:-[xytrblse])?-/.test(base)) return !EDGE_NOT_COLOUR.test(base)
  return /^(?:fill|stroke|decoration|caret|accent|placeholder|from|via|to|divide)-/.test(base) && !/^(?:stroke|divide|decoration)-\d+$/.test(base)
}
const isTypeClass = (base) => new RegExp(`^(?:text-(?:${SIZE})|font-(?:${WEIGHT})|type-.+|tracking-.+|leading-.+)$`).test(base)

/** The names a file imports from @/components/ui. */
function uiComponentNames(code) {
  const names = new Set()
  for (const match of code.matchAll(/import\s*\{([^}]*)\}\s*from\s*['"]@\/components\/ui\/[^'"]+['"]/g)) {
    for (const part of match[1].split(',')) {
      const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/).at(-1)
      if (/^[A-Z]/.test(name ?? '')) names.add(name)
    }
  }
  return names
}

/** SC22: the class strings given to a component of components/ui, as [component, classes]. */
function componentClassNames(code, names) {
  const out = []
  for (const match of code.matchAll(/<([A-Z][A-Za-z]*)\b((?:[^<>]|=>|<[^>]*>)*?)\/?>/g)) {
    if (!names.has(match[1])) continue
    for (const text of classStrings(match[2])) out.push([match[1], text])
  }
  return out
}

/** Violations of one source file of the code scope: { RULE: count }. `path` is relative to apps/web/src. */
/**
 * The elements marked data-free-name whose content is not one data expression: literal text, t(…), a string, or more than one child (SC46, Reviewer
 * 24.2l). verify:screen turns the wrap of such a name into a warning, so a title the app wrote must not wear the mark.
 */
const oneExpression = (content) => {
  if (!content.startsWith('{')) return false
  let depth = 0
  for (let at = 0; at < content.length; at += 1) {
    if (content[at] === '{') depth += 1
    else if (content[at] === '}') depth -= 1
    if (depth === 0) return at === content.length - 1
  }
  return false
}

export function freeNameMisuse(code) {
  let count = 0
  for (const match of code.matchAll(/data-free-name\b/g)) {
    // The end of the opening tag: the first > outside braces and quotes.
    let depth = 0
    let quote = null
    let end = -1
    for (let at = match.index; at < code.length; at += 1) {
      const char = code[at]
      if (quote) { if (char === quote) quote = null; continue }
      if (char === '"' || char === "'" || char === '`') quote = char
      else if (char === '{') depth += 1
      else if (char === '}') depth -= 1
      else if (char === '>' && depth === 0) { end = at; break }
    }
    if (end === -1 || code[end - 1] === '/') { count += 1; continue }
    const close = code.indexOf('</', end)
    const content = code.slice(end + 1, close === -1 ? undefined : close).trim()
    if (!oneExpression(content) || /^(?:t\(|['"`]|<)/.test(content.slice(1, -1).trim())) count += 1
  }
  return count
}

/** The one place a native file input is drawn (24.2q): every other picker uses this block. */
const FILE_FIELD = /(?:^|\/)shared\/ui\/file-field\.tsx$/
/** The one place a control may go without its touch layer: a glossary word inside a sentence of the story reader (24.2q). */
const INLINE_HIT = /(?:^|\/)features\/stories\/ui\/reader-blocks\.tsx$/
/** The one block whose keys verify:screen holds to the WCAG 2.5.8 floor (24 px) instead of 44: the app's Hangul keyboard (Lead 2026-12-10, 24.2r). */
const HANGUL_KEYBOARD = /(?:^|\/)shared\/ui\/hangul-keyboard\.tsx$/

/** The end of the JSX opening tag that starts at `start` (`<Name …>`): [index after it, self-closing], skipping braces and quotes. */
function openingTagEnd(code, start) {
  let depth = 0
  let quote = ''
  for (let index = start + 1; index < code.length; index += 1) {
    const char = code[index]
    if (quote !== '') { if (char === quote) quote = ''; continue }
    if (char === '"' || char === "'" || char === '`') quote = char
    else if (char === '{') depth += 1
    else if (char === '}') depth -= 1
    else if (char === '>' && depth === 0) return [index + 1, code[index - 1] === '/']
  }
  return [code.length, true]
}

/** The index after the element that opens at `start`: its opening tag when self-closing, otherwise its matching closing tag. */
function elementEnd(code, start) {
  const name = /^<([A-Za-z][\w.]*)/.exec(code.slice(start))?.[1]
  const [afterOpen, selfClosing] = openingTagEnd(code, start)
  if (name === undefined || selfClosing) return afterOpen
  let depth = 1
  const tag = new RegExp(`<(/?)${name.replace('.', '\\.')}(?=[\\s/>])`, 'g')
  tag.lastIndex = afterOpen
  for (let match = tag.exec(code); match !== null; match = tag.exec(code)) {
    if (match[1] === '/') { depth -= 1; if (depth === 0) return code.indexOf('>', match.index) + 1; continue }
    const [after, closes] = openingTagEnd(code, match.index)
    if (!closes) depth += 1
    tag.lastIndex = after
  }
  return code.length
}

/**
 * The direct child elements of the body code[from, to), wherever they sit (inside {cond ? … : null} too): their opening tag, and whether they come
 * out of a .map() (a list of any length: chips, presets, page numbers), which is a collection, not a group of 2–4 actions.
 */
function directChildTags(code, from, to) {
  const tags = []
  for (let index = from; index < to; ) {
    const next = code.slice(index, to).search(/<[A-Za-z]/)
    if (next < 0) break
    const start = index + next
    const [afterOpen] = openingTagEnd(code, start)
    tags.push({ tag: code.slice(start, afterOpen), mapped: /\.map\(/.test(code.slice(index, start)) })
    index = elementEnd(code, start)
  }
  return tags
}

/**
 * An action button: a Button, a link styled as one (buttonVariants), or a component of the screen named …Button, …Action or …Link (StudyLink,
 * AllLink: they draw a button link). The router's Link and AppLink count only when styled with buttonVariants (a plain text link is not a button).
 */
const ACTION_TAG = /^<(?:Button|[A-Z]\w*(?:Button|Action)|(?!App)[A-Z]\w+Link)\b|\bbuttonVariants\(/
const BUTTON_CLASS = /\bbuttonVariants\(/
/** An icon button (size icon, icon-sm, icon-lg): a tool of a bar, not one of the labelled actions of a group. */
const ICON_SIZE = /\bsize=["'{`\s]*icon/

/**
 * Every element with flex-wrap in its class (except ActionGroup itself): its start index, its tag name, and its direct children, each with its
 * opening tag, whether it comes out of a .map(), and whether it is an action button (SC48 counts the literal, non-icon ones).
 */
export function flexWrapGroups(code) {
  // A class computed once from buttonVariants (`const tool = buttonVariants(…)`) and passed as className={tool}.
  const buttonClasses = [...code.matchAll(/\bconst\s+(\w+)\s*=\s*buttonVariants\(/g)].map((found) => found[1])
  const isAction = (tag) => ACTION_TAG.test(tag) || BUTTON_CLASS.test(tag) || buttonClasses.some((name) => new RegExp(`className=\\{\\s*${name}\\s*\\}`).test(tag))
  const groups = []
  for (const match of code.matchAll(/<([a-z][\w]*|[A-Z][\w.]*)\b/g)) {
    if (match[1] === 'ActionGroup') continue
    const [afterOpen, selfClosing] = openingTagEnd(code, match.index)
    if (selfClosing) continue
    const opening = code.slice(match.index, afterOpen)
    if (!classStrings(opening).flatMap(classesOf).some(([, base]) => base === 'flex-wrap')) continue
    const children = directChildTags(code, afterOpen, elementEnd(code, match.index)).map((child) => ({ ...child, action: isAction(child.tag) && !ICON_SIZE.test(child.tag) }))
    groups.push({ start: match.index, name: match[1], children })
  }
  return groups
}

/**
 * SC48: the start index of each element with flex-wrap whose direct children hold two action buttons or more (M24 P8). A button made by .map() is a
 * list of any length, so it counts as two (M24 R2: the chapter editor's "add a block" buttons); chips made by .map() are not actions and never count.
 */
export function raggedActionGroupStarts(code) {
  const weight = (child) => (!child.action ? 0 : child.mapped ? 2 : 1)
  return flexWrapGroups(code).filter((group) => group.children.reduce((sum, child) => sum + weight(child), 0) >= 2).map((group) => group.start)
}

/** SC48: how many such elements the code has. */
export function raggedActionGroups(code) {
  return raggedActionGroupStarts(code).length
}

function topLevelAttrValue(opening, attrName) {
  let depth = 0
  let quote = ''
  for (let index = 0; index < opening.length; index += 1) {
    const char = opening[index]
    if (quote !== '') {
      if (char === quote && opening[index - 1] !== '\\') quote = ''
      continue
    }
    if (char === '"' || char === "'" || char === '`') {
      quote = char
      continue
    }
    if (char === '{') {
      depth += 1
      continue
    }
    if (char === '}') {
      depth = Math.max(0, depth - 1)
      continue
    }
    if (depth === 0 && /\s/.test(opening[index - 1] ?? '') && opening.startsWith(attrName, index)) {
      const afterName = index + attrName.length
      const next = opening[afterName] ?? ''
      if (next === '' || /[\s=/>]/.test(next)) {
        const rest = opening.slice(afterName).trimStart()
        if (!rest.startsWith('=')) return ''
        return rest.slice(1).trimStart()
      }
    }
  }
  return null
}

function isRaisedSurfaceOpening(opening) {
  const rest = topLevelAttrValue(opening, 'surface')
  if (rest === null) return true
  if (/^["']raised["']/.test(rest)) return true
  if (!rest.startsWith('{')) return false
  let depth = 0
  let quote = ''
  for (let index = 0; index < rest.length; index += 1) {
    const char = rest[index]
    if (quote !== '') {
      if (char === quote && rest[index - 1] !== '\\') quote = ''
      continue
    }
    if (char === '"' || char === "'" || char === '`') quote = char
    else if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) return /['"`]raised['"`]/.test(rest.slice(1, index))
    }
  }
  return false
}

/**
 * SC50: a raised <SectionSurface> (default surface or surface="raised") nested inside another raised <SectionSurface> in the same JSX file,
 * unless an intervening element carries data-preview-frame.
 */
export function nestedRaisedSurfaces(code) {
  const raised = []
  const previewFrames = []
  for (const match of code.matchAll(/<([a-z][\w]*|[A-Z][\w.]*)\b/g)) {
    const start = match.index
    const [afterOpen, selfClosing] = openingTagEnd(code, start)
    const opening = code.slice(start, afterOpen)
    const end = selfClosing ? afterOpen : elementEnd(code, start)
    if (!selfClosing && topLevelAttrValue(opening, 'data-preview-frame') !== null) {
      previewFrames.push({ start, afterOpen, end })
    }
    if (match[1] === 'SectionSurface' && isRaisedSurfaceOpening(opening)) {
      raised.push({ start, afterOpen, end })
    }
  }
  let violations = 0
  for (const inner of raised) {
    const nested = raised.some(
      (outer) =>
        outer.start < inner.start &&
        inner.start < outer.end &&
        !previewFrames.some((frame) => outer.start < frame.start && frame.afterOpen <= inner.start && inner.start < frame.end),
    )
    if (nested) violations += 1
  }
  return violations
}

export function checkTsx(source, path) {
  const code = stripComments(source)
  const counts = {}
  const add = (rule, count = 1) => { if (count > 0) counts[rule] = (counts[rule] ?? 0) + count }
  const strings = classStrings(code)
  const classes = strings.flatMap(classesOf)

  add('SC16', classes.filter(([raw, base]) => /(?:^|:)dark:/.test(raw) && isColourClass(base)).length)
  add('SC17', (code.match(/<(?:button|input|select|textarea|dialog|table|thead|tbody|tfoot|tr|th|td|hr)(?=[\s/>])/g) ?? []).length)
  if (!FILE_FIELD.test(path)) add('SC17', (code.match(/\btype=(?:["']file["']|\{\s*["'`]file["'`]\s*\})/g) ?? []).length)
  // data-hit="inline" drops the 44 px touch layer (WCAG 2.5.8 inline exception): only the reader's glossary words inside a sentence (Lead 2026-12-10).
  if (!INLINE_HIT.test(path)) add('SC17', (code.match(/\bdata-hit=(?:["']inline["']|\{\s*["'`]inline["'`]\s*\})/g) ?? []).length)
  // data-hangul-keyboard lowers the touch floor of the keys inside it to 24 px (verify-screen-phone KEY_MIN_PX): only on the app's Hangul keyboard.
  // data-hangul-keyboard lowers the touch floor of the [data-key] keys inside it; both markers belong to the keyboard only (d1, Lead 2026-12-10).
  // data-key counts on a control (a Button, Toggle or the keyboard's Key); an illustration's data-key (CoverIllustration) is not a target.
  if (!HANGUL_KEYBOARD.test(path)) add('SC17', (code.match(/\bdata-hangul-keyboard\b/g) ?? []).length + (code.match(/<(?:Button|Toggle\w*|Key)\b[^>]*\bdata-key\b(?!-)/g) ?? []).length)
  add('SC19', (code.match(/\basChild\b|data-\[state=|\btype=["'](?:single|multiple)["']/g) ?? []).length)
  add('SC20', (code.match(/<a\s[^>]*href=["'{`]*\//g) ?? []).length + (code.match(/nativeButton=\{false\}/g) ?? []).length)
  add('SC21', (code.match(/<Button\b[^>]*\b(?:isLoading|isPending)\b/g) ?? []).length)
  for (const [component, text] of componentClassNames(code, uiComponentNames(code))) {
    add('SC22', classesOf(text).filter(([, base]) => isColourClass(base) || isTypeClass(base) || /^(?:rounded|shadow)(?:-|$)/.test(base) || (CONTROLS.has(component) && /^(?:h|min-h|size)-/.test(base))).length)
  }
  add('SC23', (code.match(/(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g) ?? []).length + (code.match(/\b(?:rgba?|oklch|hsla?)\(/g) ?? []).length)
  add('SC23', classes.filter(([, base]) => new RegExp(`^(?:${COLOUR_UTILITY})-(?:(?:${PALETTE})-(?:50|[1-9]00|950)|black|white)(?:/\\d+)?$`).test(base)).length)
  const scaled = strings.some((text) => /\btext-scaled-/.test(text))
  add('SC24', classes.filter(([, base]) => new RegExp(`^(?:text-(?:${SIZE})|font-(?:${WEIGHT}))$`).test(base) || base.startsWith('tracking-') || (base.startsWith('leading-') && !scaled)).length)
  if (!LOGO_FILE.test(path)) add('SC24', classes.filter(([, base]) => base === 'type-logo').length)
  add('SC25', classes.filter(([raw]) => raw.includes('[') || /^!|!$/.test(raw.replace(/^(?:[^:\s[\]]+:)+/, ''))).length)
  for (const match of code.matchAll(/style=\{\{([^}]*)\}\}/g)) if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|\b(?:color|background\w*|margin\w*|padding\w*|font\w*|width|height|gap|inset|top|left|right|bottom|border\w*|boxShadow)\s*:|\d(?:px|rem|em)\b/.test(match[1])) add('SC25')
  add('SC26', (code.match(/className=\{`[^`]*\$\{/g) ?? []).length)
  add('SC27', classes.filter(([, base]) => /^-?space-[xy]-/.test(base)).length)
  if (/(?:^|\/)features\/[^/]+\/ui\//.test(path)) add('SC27', classes.filter(([, base]) => /^-?z-/.test(base)).length)
  for (const kind of ['Dialog', 'AlertDialog', 'Sheet', 'Drawer']) {
    if (new RegExp(`<${kind}Content\\b`).test(code) && !new RegExp(`<${kind}Title\\b`).test(code)) add('SC28')
  }
  if (/<AvatarImage\b/.test(code) && !/<AvatarFallback\b/.test(code)) add('SC28')
  add('SC46', freeNameMisuse(code))
  add('SC48', raggedActionGroups(code))
  add('SC50', nestedRaisedSurfaces(code))
  return counts
}

/**
 * The identifiers ADR 0007 item 9 keeps on purpose: the lowercase or upper-case studybloom of packages, stored keys, the app id, the e2e hook, the id
 * namespace and the `// studybloom:` mark of components/ui; the stored palette id studybloom-bloom; the internal keyboard font StudyBloom Keys. The
 * display name "StudyBloom" is not one of them.
 */
const KEPT_IDENTIFIERS = /studybloom-bloom|StudyBloom Keys|studybloom|STUDYBLOOM/g

/** SC45: words of the flower motif in a source, after its comments and the kept identifiers are taken out. */
export function flowerWords(source) {
  const code = stripComments(source.replace(/<!--[\s\S]*?-->/g, ' ')).replace(KEPT_IDENTIFIERS, ' ')
  return (code.match(/bloom|blossom|petal/gi) ?? []).length
}

const FLOWER_SHELL_FILES = new Set(['apps/web/index.html', 'apps/web/vite.config.ts', 'apps/web/capacitor.config.ts', 'apps/web/android/app/src/main/res/values/strings.xml', 'apps/web/ios/App/App/Info.plist'])

/** SC45 scope (repo paths): the web source with its tests (not the generated route tree), the e2e specs, the app shell files, the edge functions. */
export function inFlowerScope(path) {
  if (FLOWER_SHELL_FILES.has(path)) return true
  if (path.startsWith(`${WEB_SRC}/`)) return /\.(?:tsx?|css)$/.test(path) && !path.endsWith('.gen.ts')
  if (path.startsWith('apps/web/e2e/')) return /\.tsx?$/.test(path)
  return path.startsWith('supabase/functions/') && path.endsWith('.ts')
}

/** Import rules of every source file of apps/web/src (SC29, SC31) and of components/ui (SC1, SC35). */
export function checkImports(source, path) {
  const code = stripComments(source)
  const counts = {}
  const add = (rule, count = 1) => { if (count > 0) counts[rule] = (counts[rule] ?? 0) + count }
  const specs = [...code.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((match) => match[1])
  add('SC29', specs.filter((spec) => /^(?:@heroicons\/|@hugeicons\/|@tabler\/icons|react-icons|@phosphor-icons\/|@radix-ui\/react-icons|lucide$)/.test(spec)).length)
  add('SC31', specs.filter((spec) => spec === 'sonner').length)
  if (/^components\/ui\//.test(path)) {
    add('SC1', specs.filter((spec) => /^(?:@\/features|@\/l10n|@tanstack\/react-router|@supabase\/|@powersync\/)/.test(spec)).length)
    add('SC35', (code.match(/\b(?:aria-label|title)="[^"{]*[A-Za-z][^"]*"/g) ?? []).length + (code.match(/<span className="sr-only">\s*[A-Za-z][^<{]*<\/span>/g) ?? []).length)
  }
  return counts
}

/** The code scope: the TSX (not tests) of features/<x>/ui, shared/ui and app. `path` is relative to apps/web/src or the repo. */
export function inCodeScope(path) {
  if (!path.endsWith('.tsx') || /\.test\.tsx$/.test(path)) return false
  const inner = path.startsWith(`${WEB_SRC}/`) ? path.slice(WEB_SRC.length + 1) : path
  return /^features\/[^/]+\/ui\//.test(inner) || inner.startsWith('shared/ui/') || inner.startsWith('app/')
}

/** SC10: a CSS file of apps/web/src that is not one of the two the rules allow. */
export function strayCss(paths) {
  return paths.filter((path) => path.endsWith('.css') && path !== `${WEB_SRC}/index.css` && path !== `${WEB_SRC}/shared/styles/behaviour.css`)
}

/** Splits current per-file counts against the baseline: `fresh` (count above what the baseline allows) fails; `fixed` (baseline above the count) must shrink. */
export function compareCounts(current, baseline) {
  const fresh = []
  const fixed = []
  for (const rule of new Set([...Object.keys(current), ...Object.keys(baseline)])) {
    const now = current[rule] ?? {}
    const allowedByFile = baseline[rule] ?? {}
    for (const path of Object.keys(now).sort()) {
      const allowed = allowedByFile[path] ?? 0
      if (now[path] > allowed) fresh.push({ rule, path, count: now[path], allowed })
    }
    for (const path of Object.keys(allowedByFile).sort()) {
      const count = now[path] ?? 0
      if (count < allowedByFile[path]) fixed.push({ rule, path, count, allowed: allowedByFile[path] })
    }
  }
  return { fresh, fixed }
}

/** V4: the size of the two UI rule files. */
export function docLimitViolations({ designLines, uiSkillFiles }) {
  const out = []
  if (designLines > DESIGN_MAX_LINES) out.push({ rule: 'V4', path: 'DESIGN.md', message: `${designLines} lines, at most ${DESIGN_MAX_LINES}: merge or drop a rule to add one.` })
  const lines = uiSkillFiles.reduce((sum, file) => sum + file.lines, 0)
  if (uiSkillFiles.length > 1) out.push({ rule: 'V4', path: '.claude/skills/ui/', message: `${uiSkillFiles.length} files, only SKILL.md is allowed.` })
  else if (lines > UI_SKILL_MAX_LINES) out.push({ rule: 'V4', path: '.claude/skills/ui/SKILL.md', message: `${lines} lines, at most ${UI_SKILL_MAX_LINES}.` })
  return out
}

/** V5: skill folders not in the allow list. */
export function skillDirViolations(found, allowed) {
  return Object.entries(found).flatMap(([root, names]) => names
    .filter((name) => !(allowed[root] ?? []).includes(name))
    .map((name) => ({ rule: 'V5', path: `${root}/${name}`, message: `Not an allowed skill. A new skill is an owner decision: add it to ALLOWED_SKILLS in scripts/check-ui.mjs.` })))
}

/** Paths the rule files name although they are not in the repo: a machine-only override file and a folder agents must not write. */
const ABSENT_ON_PURPOSE = new Set(['apps/web/.env.development.local', 'docs/superpowers'])
const REPO_DIRS = /^(?:apps|docs|scripts|tools|supabase|powersync|\.claude|\.agents|\.github)\//
const PLACEHOLDER = /[<>*{}$…|]/

/**
 * V6: references of a rule file that do not resolve. Markdown links resolve from the file's folder; code spans that start with a repo folder resolve from the root;
 * `skill \`name\`` must be a folder of .claude/skills or .agents/skills. Placeholders (`<x>`, `*`, `{a,b}`) and URLs are skipped.
 */
export function brokenRefs(file, text, exists) {
  const out = []
  const seen = new Set()
  const report = (ref, target) => {
    if (seen.has(ref)) return
    seen.add(ref)
    if (!exists(target)) out.push({ rule: 'V6', path: file, ref, message: `points at ${ref}, which does not exist` })
  }
  const dir = posix.dirname(file)
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const path = target.split('#')[0]
    if (path === '' || /^[a-z]+:/i.test(path) || PLACEHOLDER.test(path)) continue
    report(path, posix.normalize(posix.join(dir, path)).replace(/\/$/, ''))
  }
  for (const [, span] of text.matchAll(/`([^`\s]+)`/g)) {
    const path = span.replace(/:\d+(?:-\d+)?$/, '')
    if (!REPO_DIRS.test(path) || PLACEHOLDER.test(path)) continue
    report(path, path.replace(/\/$/, ''))
  }
  for (const [, name] of text.matchAll(/\bskill \[?`([a-z0-9-]+)`/gi)) {
    if (seen.has(name)) continue
    seen.add(name)
    if (!exists(`.claude/skills/${name}`) && !exists(`.agents/skills/${name}`)) out.push({ rule: 'V6', path: file, ref: name, message: `names the skill ${name}, which does not exist` })
  }
  return out
}

function walk(dir, keep, out = []) {
  if (!existsSync(join(ROOT, dir))) return out
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') walk(path, keep, out)
    } else if (keep(path)) out.push(path)
  }
  return out
}

const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const lineCount = (text) => text.split('\n').length - (text.endsWith('\n') ? 1 : 0)

/** Per-rule, per-file counts of the repo (zero counts left out). */
export function currentCounts() {
  const counts = Object.fromEntries(CODE_RULES.map((rule) => [rule, {}]))
  const merge = (path, found) => { for (const [rule, count] of Object.entries(found)) if (count > 0) counts[rule][path] = (counts[rule][path] ?? 0) + count }
  for (const path of walk(WEB_SRC, (file) => /\.(?:tsx?|css)$/.test(file))) {
    const inner = path.slice(WEB_SRC.length + 1)
    if (path.endsWith('.css')) continue
    if (/\.test\.tsx?$/.test(path)) continue
    merge(path, checkImports(read(path), inner))
    if (inCodeScope(path)) merge(path, checkTsx(read(path), inner))
  }
  for (const path of strayCss(walk(WEB_SRC, (file) => file.endsWith('.css')))) merge(path, { SC10: 1 })
  const flowerFiles = [...walk(WEB_SRC, inFlowerScope), ...walk('apps/web/e2e', inFlowerScope), ...walk('supabase/functions', inFlowerScope), ...[...FLOWER_SHELL_FILES].filter((path) => existsSync(join(ROOT, path)))]
  for (const path of flowerFiles) merge(path, { SC45: flowerWords(read(path)) })
  return counts
}

/** Skills a package links in after `pnpm install`: the entries of the folder's .gitignore. */
function linkedSkills(root) {
  const ignore = `${root}/.gitignore`
  return existsSync(join(ROOT, ignore)) ? read(ignore).split('\n').map((line) => line.trim()).filter((line) => line.startsWith('/')).map((line) => line.slice(1)) : []
}

function skillFolders() {
  const allowed = Object.fromEntries(Object.entries(ALLOWED_SKILLS).map(([root, names]) => [root, [...names, ...linkedSkills(root)]]))
  const found = {}
  for (const root of Object.keys(ALLOWED_SKILLS)) {
    found[root] = existsSync(join(ROOT, root)) ? readdirSync(join(ROOT, root), { withFileTypes: true }).filter((entry) => !entry.name.startsWith('.') && (entry.isDirectory() || entry.isSymbolicLink())).map((entry) => entry.name) : []
  }
  return { found, allowed }
}

/**
 * SC47 (M24 P4, owner 2026-12-11; DESIGN.md "Màu nhận ra trụ cột"): object file → the one pillar it paints. A pillar colour names its pillar, so a
 * deck cover is the vocab paper on every screen; the home page once turned the covers through the exam, story, class and award papers.
 */
export const OBJECT_PILLARS = {
  'apps/web/src/shared/ui/objects/deck-cover.tsx': 'vocab',
  'apps/web/src/shared/ui/objects/story-book.tsx': 'story',
  'apps/web/src/shared/ui/objects/class-ticket.tsx': 'class',
  'apps/web/src/features/classes/ui/class-mark-tile.tsx': 'class',
  'apps/web/src/features/classes/ui/assignment-due.tsx': 'class',
  'apps/web/src/shared/ui/objects/exam-paper.tsx': 'exam',
  // The answer sheet and the writing sheet on the format cards of /exams (owner 2026-12-23).
  'apps/web/src/features/exams/ui/exam-format-sheets.tsx': 'exam',
  // The deck row of the Today page (S06): its first-letter tile stands for the deck (M24 review R1).
  'apps/web/src/features/study/ui/today-deck-row.tsx': 'vocab',
  // The first-letter tile of a card in the list after a session: it stands for a card, the vocab pillar's object (M24 review R1 scan).
  'apps/web/src/features/study/ui/session-complete.tsx': 'vocab',
  // The four game tiles of Ôn tập (S08): games of the vocab pillar, told apart by icon and name (M24 review, Lead 2026-12-11).
  'apps/web/src/features/review/ui/review-game-picker.tsx': 'vocab',
  // The study card: a card of the vocab pillar, its deck chip included (M24 badge pillar, Lead 2026-12-11).
  'apps/web/src/shared/ui/objects/study-card.tsx': 'vocab',
}
/** The objects whose pillar is fixed, by JSX tag: a screen never picks their tone (README M24 review :58, owner 2026-12-11 "P4 làm trước main"). */
const FIXED_TONE_TAGS = {
  DeckCover: 'vocab',
  DeckCoverThumb: 'vocab',
  StoryBook: 'story',
  ClassTicket: 'class',
  ClassMarkTile: 'class',
  AssignmentDateTile: 'class',
  MiniSheet: 'exam',
  ExamRowContent: 'exam',
  ExamListRow: 'exam',
}
const PILLAR_TOKEN = /\b(?:pillar|deck-stack)-(vocab|exam|story|class|progress|award)\b/g
/** A pillar named through a component prop (<Badge variant="exam">, <Progress tone="story">): the colour comes from the variant, not a class. */
const PILLAR_PROP = /\b(variant|tone)\s*=\s*\{?\s*["'](vocab|exam|story|class|progress|award)["']/g

/** The attribute text of every `<tag …>` opening tag of `text`, read to the `>` or `/>` outside braces (an expression may hold `>`). */
export function jsxOpeningTags(text, tag) {
  const out = []
  for (const match of text.matchAll(new RegExp(`<${tag}(?![\\w.])`, 'g'))) {
    let depth = 0
    let index = match.index + match[0].length
    for (; index < text.length; index += 1) {
      const char = text[index]
      if (char === '{') depth += 1
      else if (char === '}') depth -= 1
      else if (char === '>' && depth === 0) break
    }
    out.push(text.slice(match.index + match[0].length, index))
  }
  return out
}

const PILLAR_NAME = /\b(?:pillar|deck-stack)-(vocab|exam|story|class|progress|award)\b|['"](vocab|exam|story|class|progress|award)['"]/g
const CONST_ARRAY = /\bconst\s+(\w+)(?:\s*:[^=\n]+)?\s*=\s*\[([^\]]*)\]/g

/**
 * SC47 rotations (M24 review R1): a constant array naming two or more pillars that is picked by `% NAME.length`. A pillar colour names its pillar,
 * so taking the next one down a list paints one object in another pillar's colour; the P4 scan read only the object files and missed one.
 */
export function pillarRotations(text) {
  const out = []
  for (const [, name, body] of text.matchAll(CONST_ARRAY)) {
    const pillars = [...new Set([...body.matchAll(PILLAR_NAME)].map((match) => match[1] ?? match[2]))]
    if (pillars.length < 2) continue
    // `% NAME.length` anywhere, or NAME read at an index with a remainder in it: NAME[i % 6], NAME[(i + 1) % n], NAME.at(i % n).
    const byLength = new RegExp(`%\\s*${name}\\.length\\b`).test(text)
    const byIndex = new RegExp(`\\b${name}\\s*(?:\\[[^\\]]*%|\\.at\\([^)]*%)`).test(text)
    if (byLength || byIndex) out.push({ name, pillars })
  }
  return out
}

/** SC47 problems of `files` ([{ path, text }]): another pillar's token in an object file, a tone handed to an object whose pillar is fixed, pillars taken in turn. */
export function objectPillarViolations(files) {
  const out = []
  for (const { path, text } of files) {
    const own = OBJECT_PILLARS[path]
    if (own !== undefined) {
      for (const match of text.matchAll(PILLAR_TOKEN)) {
        if (match[1] !== own) out.push({ path, message: `paints ${match[0]}: ${path.split('/').pop()} is the ${own} pillar's object (OBJECT_PILLARS, SC47)` })
      }
      for (const match of text.matchAll(PILLAR_PROP)) {
        if (match[2] !== own) out.push({ path, message: `paints ${match[1]} ${match[2]}: ${path.split('/').pop()} is the ${own} pillar's object (OBJECT_PILLARS, SC47)` })
      }
    }
    for (const [tag, pillar] of Object.entries(FIXED_TONE_TAGS)) {
      for (const attrs of jsxOpeningTags(text, tag)) {
        if (/(?:^|\s)tone=/.test(attrs)) out.push({ path, message: `hands <${tag}> a tone: its pillar is fixed (${pillar}, OBJECT_PILLARS, SC47)` })
      }
    }
    for (const { name, pillars } of pillarRotations(text)) {
      out.push({ path, message: `turns ${name} (${pillars.join(', ')}) by index: an object keeps its own pillar colour (SC47)` })
    }
  }
  return out
}

/** SC47 on the repo: the object files and every TS and TSX file of apps/web/src outside tests. */
export function repoObjectPillarViolations() {
  const paths = walk(WEB_SRC, (path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path))
  return objectPillarViolations(paths.map((path) => ({ path, text: read(path) })))
}

/** V4, V5, V6 of the repo. */
export function ruleFileViolations() {
  const uiSkill = '.claude/skills/ui'
  const uiSkillFiles = existsSync(join(ROOT, uiSkill)) ? walk(uiSkill, () => true).map((path) => ({ path, lines: lineCount(read(path)) })) : []
  const out = docLimitViolations({ designLines: existsSync(join(ROOT, 'DESIGN.md')) ? lineCount(read('DESIGN.md')) : 0, uiSkillFiles })
  const { found, allowed } = skillFolders()
  out.push(...skillDirViolations(found, allowed))
  const exists = (path) => ABSENT_ON_PURPOSE.has(path) || existsSync(join(ROOT, normalize(path)))
  const agents = existsSync(join(ROOT, '.claude/agents')) ? readdirSync(join(ROOT, '.claude/agents')).filter((name) => name.endsWith('.md')).map((name) => `.claude/agents/${name}`) : []
  for (const file of ['AGENTS.md', 'CLAUDE.md', 'DESIGN.md', `${uiSkill}/SKILL.md`, ...agents]) {
    if (existsSync(join(ROOT, file)) && statSync(join(ROOT, file)).isFile()) out.push(...brokenRefs(file, read(file), exists))
  }
  return out
}

/**
 * Q1 mode: 'warn' prints and passes, 'block' fails. It warned for the first run (M24 P2, README section 4 step 1); the Lead set the thresholds from
 * the spread (the owner let the Lead settle them, 2026-12-11) and turned it to 'block' once scripts/quantity-keys.mjs counted 0 (README §4 step 4).
 */
export const QUANTITY_GUARD = 'block'

/** Q1: the lines to print for an inventory report (scripts/quantity-keys.mjs) and whether they fail the check in this mode. */
export function quantityFindings(report, mode = QUANTITY_GUARD) {
  const lines = [
    ...report.unknown.map((id) => `${id}: shows a quantity but is not in scripts/quantity-catalogue.mjs`),
    ...report.stale.map((id) => `${id}: in scripts/quantity-catalogue.mjs but no message shows it as a quantity`),
    ...report.vars.map(({ id, message }) => `${id}: ${message}`),
    ...(report.labels ?? []).map(({ id, message }) => `${id}: ${message}`),
    ...(report.primary ?? []).map(({ id, message }) => `${id}: ${message}`),
    ...(report.format ?? []).map(({ id, message }) => `${id}: ${message}`),
    ...report.drift.filter((group) => group.pending === undefined).map((group) => `${group.group}: one idea shown by ${group.problems.map((problem) => (problem.kind === 'measure' ? `${Object.keys(problem.detail).join(' and ')}` : `"${problem.quantity}" as {${Object.keys(problem.detail).join('} and {')}}`)).join('; ')} (${group.ids.join(', ')})`),
  ]
  return { lines, fail: mode === 'block' && problemCount(report) > 0 }
}

const sortObject = (object) => Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)))
const writeBaseline = (baseline) => writeFileSync(join(ROOT, BASELINE_FILE), `${JSON.stringify(Object.fromEntries(Object.entries(baseline).filter(([, files]) => Object.keys(files).length > 0).map(([rule, files]) => [rule, sortObject(files)])), null, 2)}\n`)
const total = (baseline) => Object.values(baseline).reduce((sum, files) => sum + Object.values(files).reduce((a, b) => a + b, 0), 0)

/**
 * SC49 (ADR 0010): one problem a comment left in apps/web/src. With `files` ([{ path, text }]) it reads those; without, the whole scope of
 * scripts/strip-comments.mjs (the same finder its --check uses).
 */
export function commentProblems(files) {
  const found = files === undefined
    ? commentViolations()
    : files.flatMap(({ path, text }) => findComments(text, path).filter((comment) => !comment.keep).map(({ line, text: comment }) => ({ path, line, text: comment.split('\n')[0].slice(0, 80) })))
  return found.map(({ path, line, text }) => ({ rule: 'SC49', path, message: `line ${line}: ${text} (no comments in apps/web/src, ADR 0010; node scripts/strip-comments.mjs --write)` }))
}

function main(argv) {
  const counts = currentCounts()
  const baseline = existsSync(join(ROOT, BASELINE_FILE)) ? JSON.parse(read(BASELINE_FILE)) : {}
  const { fresh, fixed } = compareCounts(counts, baseline)
  if (argv.includes('--shrink-baseline')) {
    for (const { rule, path, count } of fixed) {
      if (count === 0) delete baseline[rule][path]
      else baseline[rule][path] = count
    }
    writeBaseline(baseline)
    console.log(`Lowered ${fixed.length} baseline entr${fixed.length === 1 ? 'y' : 'ies'}.`)
    return 0
  }
  const rules = [...ruleFileViolations(), ...repoObjectPillarViolations().map(({ path, message }) => ({ rule: 'SC47', path, message })), ...commentProblems()]
  const quantities = quantityFindings(repoReport())
  for (const line of quantities.lines) console.error(`[Q1${quantities.fail ? '' : ' warning'}] ${line} (node scripts/quantity-keys.mjs)`)
  for (const { rule, path, count, allowed } of fresh) console.error(`${path}\n  [${rule}] ${count} use(s), the baseline allows ${allowed}. ${RULES[rule] ?? ''} (docs/architecture/shadcn-rules.md)`)
  for (const { rule, path, count, allowed } of fixed) console.error(`${path}\n  [${rule}] down to ${count} from ${allowed}: lower the baseline (node scripts/check-ui.mjs --shrink-baseline).`)
  for (const { rule, path, message } of rules) console.error(`${path}\n  [${rule}] ${message}`)
  if (fresh.length + fixed.length + rules.length > 0 || quantities.fail) {
    console.error(`\ncheck-ui: ${fresh.length} new use(s) over the baseline, ${fixed.length} baseline entr${fixed.length === 1 ? 'y' : 'ies'} to lower, ${rules.length} rule file problem(s), ${quantities.fail ? quantities.lines.length : 0} quantity problem(s).`)
    return 1
  }
  console.log(`check-ui: OK (${CODE_RULES.length} code rules, baseline ${total(baseline)}; none new)`)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)))
