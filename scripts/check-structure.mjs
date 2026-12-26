// Checks the folder structure, file names, test placement, file size and layer direction of apps/web/src against the written convention
// (.claude/skills/folder-architecture/SKILL.md, docs/plans/v1-db-adoption-wbs.md part 2). It follows the layout v0 already has; it does not move files.
//
// Violations that existed when the checker was added are listed in scripts/structure-baseline.json. The list can only shrink: a violation that is
// not in it fails the check, and so does a listed file that no longer violates (run --shrink-baseline to drop it).
//
//   node scripts/check-structure.mjs                  the check (runs inside `pnpm lint`)
//   node scripts/check-structure.mjs --list           every current violation, grouped by rule
//   node scripts/check-structure.mjs --shrink-baseline   removes the entries that are fixed; it never adds one
//   node scripts/check-structure.mjs --init-baseline  writes the baseline from the current violations (only when the file does not exist)
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC_DIR = join(ROOT, 'apps/web/src')
const BASELINE_FILE = join(ROOT, 'scripts/structure-baseline.json')

/** One line per rule: what it checks (printed with a violation and listed in the skill). */
export const RULES = {
  S1: 'src/ holds only app, components (components/ui: the shadcn controls), features, infrastructure, l10n, routes, shared, the known root files and agent guidance (AGENTS.md, CLAUDE.md).',
  F1: 'A feature folder holds only domain, data, hooks, ui, screens and stores (there is no components/: what draws is in ui/, logic and providers are in hooks/).',
  F2: 'A feature root holds only index.ts, AGENTS.md, CLAUDE.md and feature-level tests (<name>[.contract|.integration].test.ts(x)).',
  F3: 'Every feature has an index.ts: other features import it only through that file.',
  H1: 'shared/, infrastructure/, l10n/, app/ and components/ hold only the known folders and files; a new one is a decision that edits this rule.',
  N1: 'File and folder names are kebab-case (routes/, *.d.ts, *.gen.ts, __fixtures__ excepted).',
  D1: 'domain/ is plain TypeScript: no .tsx file, no import of react or react-dom.',
  BK1: 'The web app never selects one ebook: no [data-book="…"] with a value in CSS or code ([data-book] alone is fine). The look of a book lives in packages/ebook-templates, where the series guard can see it (ADR-0014).',
  I1: 'Imports go routes -> app -> features -> shared/infrastructure/l10n; never the other way (infrastructure -> shared and shared -> l10n are fine).',
  I2: 'Within a feature, imports follow the layer matrix: domain -> domain only (and never infrastructure/ or framework packages, an `import type` included); data -> domain/data; stores -> domain/stores; hooks -> domain/data/stores/hooks; ui -> domain/stores/ui (value imports from data/ or screens/ forbidden); screens -> all layers.',
  I3: 'Business modules (features/<x>, x !== admin) must not import features/admin: shared helpers belong in shared/ or infrastructure/, auth roles in features/auth/, and site composition in app/.',
  T1: 'A test sits next to the file it tests (x.test.ts beside x.ts). A test with no single subject is named <name>.contract.test.ts (or .integration.test.ts when it spans files).',
  M1: 'A migration is supabase/migrations/<14-digit timestamp>_<verb>_<object>.sql (verbs: create, add, alter, drop, backfill, rename, seed, schedule; lowercase snake_case).',
  M2: 'Two migrations never share a timestamp.',
  R1: 'A routine file is supabase/schemas/<public|private>/<functions|procedures>/<domain>/<routine_name>.sql.',
  R2: 'A routine is named <fc|sp>_<domain>_<action>_<entity>[_qualifier]; functions are fc_, procedures are sp_.',
  R3: 'The domain folder matches the domain in the routine name.',
  R4: 'The domain is in the agreed list of supabase/schemas/README.md.',
  R5: 'The file defines the routine it is named after, in the schema folder it sits in, under functions/ or procedures/ as its kind.',
  R6: 'The routine has its metadata comment (domain: <the folder>, ...).',
  T2: 'A pgTAP test is supabase/tests/database/<object>.test.sql (plain-SQL tests are supabase/tests/sql/<object>.test.sql).',
  X1: 'An Edge Function is supabase/functions/<kebab-name>/.',
  X2: 'Edge Function source files are kebab-case.',
  X3: 'An Edge Function folder has an index.ts entry point.',
  P1: 'powersync/ holds only sync-config.yaml.',
  Q1: 'A script in scripts/ is kebab-case.<mjs|sh|py>; a script test sits next to its script.',
  G1: 'A docs/ folder or Markdown file is lower-kebab-case (README.md, and the archived DISCOVERY/BRIEF/QUALITY/QA/DECISION files of docs/archive/ui-redesign/explorations/<screen>/, excepted; _generated is the one underscore folder).',
  G2: 'A Markdown name says what the document is about, not its state: no round<N>, final, tmp, new, old, notes or draft.',
  G3: 'docs/ root holds only README.md: put a document in a folder listed in docs/README.md (product/, architecture/, plans/, process/, runbooks/, screens/, archive/ …).',
  G4: 'An ADR in docs/architecture/decisions/ is <4-digit number>-<kebab-name>.md; numbers are never reused.',
  G5: 'A raster image under docs/ sits in docs/process/ui-exemplars/ (approved exemplars) or in docs/process/<round>/shots/, with a README.md in its folder or above it (up to docs/process/<round>/) that names the commit and the date it was taken; the images go once the work they prove is merged (QĐ-7).',
  U1: 'A view in ui/ only draws what it is given: it takes no value import from data/, infrastructure/, the router or Supabase (types are fine). Reading and writing belong to screens/ and hooks/; a link to a page of the app is drawn with AppLink of shared/ui.',
  U2: 'screens/, hooks/, domain/ and data/ do not import the look (components/ui, shared/ui, lucide-react): it is drawn in ui/ only (shadcn-rules SC3).',
  SC2: '@base-ui/react is imported only in components/ui/; everywhere else uses the wrapped component (docs/architecture/shadcn-rules.md SC2).',
  SC4: 'cn comes from @/shared/lib/utils (it knows the type-* roles and text-scaled-*); the cn package the shadcn CLI writes does not: change the import after every `shadcn add` (docs/architecture/shadcn-rules.md SC4).',
  U3: 'ui/ only draws: a .ts file there is a types file (*-types.ts), a presentation hook (use-*.ts: translating, building an href; it cannot reach data/ or the router, see U1) or imports the design system (icon map, display helper); plain logic belongs in domain/, other hooks in hooks/.',
  U4: 'ui/ does not import a value from hooks/ or screens/ (a type is fine): a view takes what it needs as props.',
  L1: 'A source file has at most 300 lines of logic: comments, imports and blank lines are not counted (tests, l10n/messages, generated files and the CLI code of components/ui excepted).',
}

const TOP_DIRS = new Set(['app', 'components', 'features', 'infrastructure', 'l10n', 'routes', 'shared'])
const ROOT_FILES = new Set(['main.tsx', 'index.css', 'globals.d.ts', 'architecture-baseline.json', 'architecture-guard.test.ts', 'AGENTS.md', 'CLAUDE.md'])
const FEATURE_DIRS = new Set(['domain', 'data', 'hooks', 'ui', 'screens', 'stores'])
const FEATURE_ROOT_FILE = /^(index\.ts|AGENTS\.md|CLAUDE\.md|[a-z0-9]+(?:-[a-z0-9]+)*(?:\.(?:contract|integration))?\.test\.tsx?)$/
const CHILDREN = {
  components: ['ui'],
  shared: ['errors', 'hooks', 'lib', 'logging', 'stores', 'styles', 'ui'],
  infrastructure: ['capacitor', 'errors', 'logging', 'powersync', 'push', 'spreadsheet', 'supabase', 'env.ts', 'env.test.ts'],
  l10n: ['locales.ts', 'messages', 'messages.ts', 'messages.test.ts'],
  app: ['admin', 'auth', 'decks', 'dev', 'layout', 'providers', 'pwa', 'routing', 'shell', 'router.ts', 'routeTree.gen.ts'],
}
/** Layers a file of the key layer must not import. */
const FORBIDDEN = {
  shared: ['features', 'app', 'routes', 'infrastructure'],
  infrastructure: ['features', 'app', 'routes'],
  features: ['app', 'routes'],
  app: ['routes'],
  l10n: ['features', 'app', 'routes', 'infrastructure', 'shared'],
}
/** U1: what a view in features/<x>/ui/ must not import as a value: Supabase, and the router and query packages of TanStack (the table package only draws). */
const UI_FORBIDDEN_PACKAGE = /^(?:@tanstack\/(?:react-router|router-core|history|react-query|query-core)(?:\/|$)|@supabase\/)/
/** I2: intra-feature forbidden import targets (row = importing layer, set = forbidden layers in the same feature; ui -> data/hooks/screens are enforced by U1/U4). The domain row reads type imports too, the other rows value imports only. */
const INTRA_FEATURE_FORBIDDEN = {
  domain: new Set(['data', 'stores', 'hooks', 'ui', 'screens']),
  data: new Set(['stores', 'hooks', 'ui', 'screens']),
  stores: new Set(['data', 'hooks', 'ui', 'screens']),
  hooks: new Set(['ui', 'screens']),
}
/** I2: framework/database packages that domain/ must never import (in addition to D1's react/react-dom): the whole TanStack family (router, router core, query, history), not one name of it. */
const DOMAIN_FORBIDDEN_PACKAGE = /^(?:@supabase\/|@powersync\/|@tanstack\/)/
/** U2: the look the logic layers must not import: the icon package, and (by resolved path) the controls of components/ui and the blocks of shared/ui. */
const ICON_PACKAGE = /^lucide-react(?:\/|$)/
/** SC2: the primitive library under the shadcn controls; only components/ui wraps it. */
const BASE_UI_PACKAGE = /^@base-ui\/react(?:\/|$)/
/** SC4: the bare `cn` package (clsx + tailwind-merge without the app's config) that `shadcn add` writes into components/ui. */
const CN_PACKAGE = /^cn$/
const LOOK_FOLDER = /^(?:components\/ui|shared\/ui)(?:\/|$)/
/**
 * Every import of a source text, each with whether it is an `import type` / `export type` line. The part between the keyword and `from`
 * may span lines (a multi-line import list) but never a line that starts another import or export, so a declaration with no semicolon
 * (`export type N = 1`) does not run into the import below it.
 */
function moduleImports(text) {
  const imports = []
  for (const match of text.matchAll(/(?:^|\n)\s*(?:import|export)\s+(type\s+)?(?:(?!\n\s*(?:import|export)\b)[^'";])*?from\s+['"]([^'"]+)['"]|(?:^|[^\w.])import\s*\(\s*['"]([^'"]+)['"]|(?:^|\n)\s*import\s+['"]([^'"]+)['"]/g)) {
    imports.push({ spec: match[2] ?? match[3] ?? match[4], typeOnly: match[1] !== undefined })
  }
  return imports
}
/** Value imports of a source text (an `import type` / `export type` line is a type, not a dependency of the look). */
export function valueImports(text) {
  return moduleImports(text).filter(({ typeOnly }) => !typeOnly).map(({ spec }) => spec)
}
/** I2 for domain/: value and type imports alike (domain/ depends on a package through its types too, CODE-004). */
export function allImports(text) {
  return moduleImports(text).map(({ spec }) => spec)
}
const MAX_LINES = 300
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const SOURCE = /\.(ts|tsx)$/
const TEST = /\.test\.tsx?$/
// components/ui is code the shadcn CLI writes (shadcn-rules SC4): its size is not ours to split.
const EXEMPT_SIZE = [/^l10n\/messages\//, /\.gen\.ts$/, /\.d\.ts$/, /^components\/ui\//]


const MIGRATION_VERBS = ['create', 'add', 'alter', 'drop', 'backfill', 'rename', 'seed', 'schedule']
const MIGRATION = new RegExp(`^(\\d{14})_(?:${MIGRATION_VERBS.join('|')})_[a-z0-9]+(?:_[a-z0-9]+)*\\.sql$`)
const ROUTINE = /^(fc|sp)_([a-z]+)_[a-z]+_[a-z0-9]+(?:_[a-z0-9]+)*$/
/** One-off tooling and imported history outside the naming rules. */
const DOC_PROTOCOL = /^docs\/archive\/ui-redesign\/explorations\/[^/]+\/(DISCOVERY|BRIEF|QUALITY|QA|DECISION)\.md$/
const DOC_FIXED = new Set(['README.md', 'AGENTS.md', 'CLAUDE.md', 'SKILL.md'])
const DOC_STATE_WORDS = new Set(['round2', 'round3', 'final', 'tmp', 'new', 'old', 'notes', 'draft'])
/** G5: raster images (vector SVG is drawing, not a screenshot), and where they may sit under docs/. */
const RASTER = /\.(?:png|jpe?g|gif|webp|avif|bmp|tiff?)$/i
const EXEMPLAR_IMAGE = /^docs\/process\/ui-exemplars\//
const SHOTS_IMAGE = /^(docs\/process\/(?!ui-exemplars\/)[^/]+)\/shots\//
/** G5: a commit (a hex word with a digit and a letter, 7 to 40 long, not a part of a UUID or other dashed id) and an ISO date in the README of a shots folder. */
const README_COMMIT = /(?<![0-9a-zA-Z-])(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}(?![0-9a-zA-Z-])/
const README_DATE = /\b20\d{2}-\d{2}-\d{2}\b/

/** G5: what is wrong with an image under docs/ (null: nothing). The README read is the nearest one from the image's folder up to docs/process/<round>/. */
function shotProblem(path, paths, read) {
  if (EXEMPLAR_IMAGE.test(path)) return null
  const round = SHOTS_IMAGE.exec(path)?.[1]
  if (round === undefined) return RULES.G5
  const folders = []
  for (let folder = posix.dirname(path); folder.length >= round.length; folder = posix.dirname(folder)) folders.push(folder)
  const readme = folders.map((folder) => `${folder}/README.md`).find((candidate) => paths.has(candidate))
  if (readme === undefined) return `no README.md in ${posix.dirname(path)}/ or above it up to ${round}/. ${RULES.G5}`
  const text = read(readme)
  if (!README_COMMIT.test(text) || !README_DATE.test(text)) return `${readme} does not name the commit and the date the images were taken. ${RULES.G5}`
  return null
}
const EXEMPT_PREFIXES = ['supabase/functions/media/deno.lock', 'supabase/functions/package.json', 'supabase/functions/tsconfig.json', 'supabase/functions/.oxlintrc.json']

/** The domains listed in supabase/schemas/README.md ("Agreed domains"). */
export function agreedDomains(readme) {
  return new Set([...readme.matchAll(/^\|\s*`([a-z]+)`\s*\|/gm)].map((match) => match[1]))
}

/**
 * File NAMES outside apps/web/src: migrations, routine files, database tests, Edge Functions, the PowerSync config, scripts.
 * @param {string[]} paths posix paths relative to the repo root
 */
export function checkRepoFiles(paths, read) {
  const out = []
  const add = (path, rule, message) => out.push({ path, rule, message: message ?? RULES[rule] })
  const domains = agreedDomains(paths.includes('supabase/schemas/README.md') ? read('supabase/schemas/README.md') : '')
  const stamps = new Map()
  const adrs = new Map()
  const pathSet = new Set(paths)
  for (const path of paths) {
    if (EXEMPT_PREFIXES.some((prefix) => path.startsWith(prefix))) continue
    const parts = path.split('/')
    const file = parts.at(-1)
    if (parts[0] === 'docs' && RASTER.test(file)) {
      const problem = shotProblem(path, pathSet, read)
      if (problem !== null) add(path, 'G5', problem)
    } else if (parts[0] === 'supabase' && parts[1] === 'migrations') {
      const match = parts.length === 3 ? MIGRATION.exec(file) : null
      if (match === null) { add(path, 'M1'); continue }
      if (stamps.has(match[1])) add(path, 'M2', `The timestamp ${match[1]} is already used by ${stamps.get(match[1])}.`)
      stamps.set(match[1], file)
    } else if (parts[0] === 'supabase' && parts[1] === 'schemas') {
      if (parts.length === 3 && file === 'README.md') continue
      const [, , schema, kind, domain, name] = parts
      if (parts.length !== 6 || !['public', 'private'].includes(schema) || !['functions', 'procedures'].includes(kind) || !file.endsWith('.sql')) { add(path, 'R1'); continue }
      const routine = name.replace(/\.sql$/, '')
      const match = ROUTINE.exec(routine)
      if (match === null) { add(path, 'R2', `"${routine}" is not <fc|sp>_<domain>_<action>_<entity>. ${RULES.R2}`); continue }
      if ((kind === 'functions') !== (match[1] === 'fc')) add(path, 'R2', `${kind} files hold ${kind === 'functions' ? 'fc_' : 'sp_'} routines, not ${match[1]}_.`)
      if (match[2] !== domain) add(path, 'R3', `The folder "${domain}" must match the domain in the name ("${match[2]}").`)
      if (domains.size > 0 && !domains.has(domain)) add(path, 'R4', `The domain "${domain}" is not in the list of supabase/schemas/README.md; add it there first.`)
      const body = read(path)
      const created = /create\s+(?:or\s+replace\s+)?(function|procedure)\s+([a-z_]+)\.([a-z0-9_]+)\s*\(/i.exec(body)
      if (created === null) add(path, 'R5')
      else if (created[2] !== schema || created[3] !== routine) add(path, 'R5', `The file defines ${created[2]}.${created[3]} but is named ${schema}/${routine}.`)
      else if ((created[1].toLowerCase() === 'function') !== (kind === 'functions')) add(path, 'R5', `A ${created[1].toLowerCase()} must live under ${created[1].toLowerCase()}s/.`)
      const domainLine = /^domain:\s*(\S+)/m.exec(body)
      if (domainLine === null) add(path, 'R6')
      else if (domainLine[1] !== domain) add(path, 'R6', `The metadata says domain: ${domainLine[1]} but the file is in ${domain}/.`)
    } else if (parts[0] === 'supabase' && parts[1] === 'tests') {
      const ok = parts.length === 4 && ['database', 'sql'].includes(parts[2]) && /^[a-z0-9]+(?:[_-][a-z0-9]+)*\.test\.sql$/.test(file)
      const support = parts[2] === 'sql' && (parts[3] === 'support' || file.endsWith('.psql'))
      if (!ok && !support) add(path, 'T2')
    } else if (parts[0] === 'supabase' && parts[1] === 'functions') {
      if (parts.length === 3) { add(path, 'X1'); continue }
      if (!KEBAB.test(parts[2])) add(path, 'X1', `The Edge Function folder "${parts[2]}" must be kebab-case.`)
      if (SOURCE.test(file) && !/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z]+)*\.(ts|tsx)$/.test(file)) add(path, 'X2', `"${file}" must be kebab-case.`)
    } else if (parts[0] === 'docs' && file.endsWith('.md')) {
      if (DOC_PROTOCOL.test(path)) continue
      if (parts.length === 2 && file !== 'README.md') { add(path, 'G3'); continue }
      const badDir = parts.slice(1, -1).find((part) => part !== '_generated' && !KEBAB.test(part))
      const stem = file.replace(/\.md$/, '')
      if (badDir !== undefined) add(path, 'G1', `The folder "${badDir}" must be lower-kebab-case.`)
      else if (!DOC_FIXED.has(file) && !KEBAB.test(stem)) add(path, 'G1', `"${file}" is not lower-kebab-case. ${RULES.G1}`)
      else if (stem.split('-').some((word) => DOC_STATE_WORDS.has(word) || /^round\d+$/.test(word))) add(path, 'G2')
      if (path.startsWith('docs/architecture/decisions/') && file !== 'README.md') {
        const match = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/.exec(file)
        if (match === null) add(path, 'G4')
        else if (adrs.has(match[1])) add(path, 'G4', `The ADR number ${match[1]} is already used by ${adrs.get(match[1])}.`)
        else adrs.set(match[1], file)
      }
    } else if (parts[0] === 'powersync') {
      if (path !== 'powersync/sync-config.yaml') add(path, 'P1')
    } else if (parts[0] === 'scripts' && parts.length === 2 && file !== 'structure-baseline.json') {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.test)?\.(mjs|sh|py)$/.test(file)) add(path, 'Q1', `"${file}" is not kebab-case.<mjs|sh|py>. ${RULES.Q1}`)
      else if (/\.test\.mjs$/.test(file) && !paths.includes(path.replace(/\.test\.mjs$/, '.mjs'))) add(path, 'Q1', `A script test sits next to the script it tests. ${RULES.Q1}`)
    }
  }
  const functions = new Set(paths.filter((path) => /^supabase\/functions\/[^/]+\/.+/.test(path)).map((path) => path.split('/')[2]))
  for (const name of functions) if (!paths.includes(`supabase/functions/${name}/index.ts`)) add(`supabase/functions/${name}/`, 'X3')
  return out
}

const layerOf = (path) => path.split('/')[0]
/**
 * Lines of logic: blank lines, comments (`//`, `/* … *\/`, JSDoc) and import statements (one line or several, `import type`, side-effect
 * imports) do not count. A dynamic `import()` is code, and so is a line of code that ends with a comment.
 */
export function logicLines(text) {
  let count = 0
  let inComment = false
  let inImport = false
  for (const raw of text.split('\n')) {
    let line = raw.trim()
    if (inComment) {
      const end = line.indexOf('*/')
      if (end === -1) continue
      inComment = false
      line = line.slice(end + 2).trim()
    }
    if (inImport) {
      if (/\bfrom\s*['"][^'"]*['"]/.test(line)) inImport = false
      continue
    }
    if (line === '' || line.startsWith('//')) continue
    if (line.startsWith('/*')) {
      const end = line.indexOf('*/', 2)
      if (end === -1) {
        inComment = true
        continue
      }
      line = line.slice(end + 2).trim()
      if (line === '' || line.startsWith('//')) continue
    }
    if (/^import\s*['"]/.test(line)) continue
    if (/^import[\s{*]/.test(line)) {
      if (!/\bfrom\s*['"][^'"]*['"]/.test(line)) inImport = true
      continue
    }
    count += 1
  }
  return count
}

/** Resolves an import of `from` to a path in the file set (or a best guess); null for a package. */
function resolveImport(from, spec, fileSet) {
  let target
  if (spec.startsWith('@/')) target = spec.slice(2)
  else if (spec.startsWith('.')) target = posix.normalize(posix.join(posix.dirname(from), spec))
  else return null
  for (const candidate of [target, `${target}.ts`, `${target}.tsx`, `${target}/index.ts`, `${target}/index.tsx`]) if (fileSet.has(candidate)) return candidate
  return target
}

/** U2: whether an import reaches the look: the icon package, or a file of components/ui or shared/ui (by `@/` or a relative path). */
export function isLookImport(from, spec, fileSet) {
  return ICON_PACKAGE.test(spec) || LOOK_FOLDER.test(resolveImport(from, spec, fileSet) ?? '')
}

/** U3: whether a file of ui/ imports the look at all (a type import counts: an icon map may only name the icon type). */
function importsTheLook(from, text, fileSet) {
  return [...text.matchAll(/(?:from\s+|import\s+)['"]([^'"]+)['"]/g)].some((match) => isLookImport(from, match[1], fileSet))
}

/**
 * @param {string[]} paths every file under apps/web/src, posix, relative to it
 * @param {(path: string) => string} read the text of a file
 * @returns {{ path: string, rule: string, message: string }[]}
 */
export function checkStructure(paths, read) {
  const out = []
  const add = (path, rule, message) => out.push({ path, rule, message: message ?? RULES[rule] })
  const fileSet = new Set(paths)

  for (const path of paths) {
    const segments = path.split('/')
    const [top] = segments
    const file = segments.at(-1)

    // BK1: no per-book selector outside packages/ebook-templates
    if (/\.(css|tsx?)$/.test(file) && !TEST.test(file) && /\[data-book\s*[~|^$*]?=/.test(read(path))) add(path, 'BK1')

    // S1: the root of src/
    if (segments.length === 1) {
      if (!ROOT_FILES.has(file)) add(path, 'S1', `"${file}" does not belong at the root of src/. ${RULES.S1}`)
      continue
    }
    if (!TOP_DIRS.has(top)) {
      add(path, 'S1', `src/${top}/ is not a known top-level folder. ${RULES.S1}`)
      continue
    }

    // H1: children of shared, infrastructure, l10n, app
    if (CHILDREN[top] !== undefined && !CHILDREN[top].includes(segments[1])) add(path, 'H1', `${top}/${segments[1]} is not a known child of ${top}/. ${RULES.H1}`)

    // F1, F2: inside features/<feature>/
    if (top === 'features' && segments.length >= 3) {
      if (segments.length === 3) {
        if (!FEATURE_ROOT_FILE.test(file)) add(path, 'F2', `"${file}" does not belong at the root of ${segments.slice(0, 2).join('/')}/. ${RULES.F2}`)
      } else if (!FEATURE_DIRS.has(segments[2])) {
        add(path, 'F1', `${segments.slice(0, 3).join('/')}/ is not a known feature folder. ${RULES.F1}`)
      }
    }

    // N1: names (routes/ follows TanStack Router's file naming)
    if (top !== 'routes' && SOURCE.test(file)) {
      const directories = segments.slice(0, -1).filter((name) => name !== '__fixtures__')
      const badDirectory = directories.find((name) => !KEBAB.test(name))
      const exemptFile = /\.d\.ts$|\.gen\.ts$/.test(file)
      const base = file.replace(/(?:\.contract|\.integration)?(?:\.test)?\.tsx?$/, '')
      if (badDirectory !== undefined) add(path, 'N1', `folder "${badDirectory}" is not kebab-case. ${RULES.N1}`)
      else if (!exemptFile && !KEBAB.test(base)) add(path, 'N1', `"${file}" is not kebab-case. ${RULES.N1}`)
    }

    if (!SOURCE.test(file)) continue
    const isTest = TEST.test(file)
    const text = read(path)

    // SC2: Base UI only under components/ui
    if (top !== 'components') {
      const spec = [...text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((match) => match[1]).find((name) => BASE_UI_PACKAGE.test(name))
      if (spec !== undefined) add(path, 'SC2', `imports ${spec}. ${RULES.SC2}`)
    }

    // SC4: class names merge through the app's cn only
    if ([...text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].some((match) => CN_PACKAGE.test(match[1]))) add(path, 'SC4', RULES.SC4)

    // T1: a test beside its subject
    if (isTest && !/\.(contract|integration)\.test\.tsx?$/.test(file)) {
      const subject = path.replace(TEST, '')
      if (!fileSet.has(`${subject}.ts`) && !fileSet.has(`${subject}.tsx`)) add(path, 'T1', `no ${posix.basename(subject)}.ts(x) beside this test. ${RULES.T1}`)
    }
    if (isTest) continue

    // L1: size
    if (!EXEMPT_SIZE.some((pattern) => pattern.test(path))) {
      const lines = logicLines(text)
      if (lines > MAX_LINES) add(path, 'L1', `${lines} lines of logic (limit ${MAX_LINES}; comments, imports and blank lines not counted). ${RULES.L1}`)
    }

    // U1 / U2: the look (ui/) and the logic (screens/, hooks/, domain/, data/) stay apart
    const layer = /^features\/[^/]+\/(ui|screens|hooks|domain|data)\//.exec(path)?.[1]
    if (layer === 'ui') {
      const name = file.replace(/\.tsx?$/, '')
      const drawsWithDesignSystem = importsTheLook(path, text, fileSet)
      if (file.endsWith('.ts') && !/-types$/.test(name) && !/^use-/.test(name) && !drawsWithDesignSystem) add(path, 'U3')
      const reachesUp = valueImports(text).some((spec) => /^features\/[^/]+\/(hooks|screens)\//.test(resolveImport(path, spec, fileSet) ?? ''))
      if (reachesUp) add(path, 'U4')
    }
    if (layer !== undefined) {
      for (const spec of valueImports(text)) {
        if (layer === 'ui') {
          const target = resolveImport(path, spec, fileSet)
          if (UI_FORBIDDEN_PACKAGE.test(spec) || /^infrastructure\//.test(target ?? '') || /^features\/[^/]+\/data\//.test(target ?? '')) {
            add(path, 'U1', `imports ${spec}. ${RULES.U1}`)
            break
          }
        } else if (isLookImport(path, spec, fileSet)) {
          add(path, 'U2', `imports ${spec}. ${RULES.U2}`)
          break
        }
      }
    }

    // D1: domain purity
    if (/^features\/[^/]+\/domain\//.test(path) && (path.endsWith('.tsx') || /from\s+['"](?:react|react-dom)(?:\/[^'"]*)?['"]/.test(text))) add(path, 'D1')

    // I2: intra-feature dependency matrix (domain, data, stores, hooks, ui, screens)
    const featureMatch = /^features\/([^/]+)\/(domain|data|stores|hooks|ui|screens)\//.exec(path)
    if (featureMatch !== null) {
      const [, featureName, featureLayer] = featureMatch
      const intraForbidden = INTRA_FEATURE_FORBIDDEN[featureLayer]
      if (intraForbidden !== undefined) {
        const specs = featureLayer === 'domain' ? allImports(text) : valueImports(text)
        for (const spec of specs) {
          if (featureLayer === 'domain' && DOMAIN_FORBIDDEN_PACKAGE.test(spec)) {
            add(path, 'I2', `domain/ imports framework/infrastructure package (${spec}). ${RULES.I2}`)
            break
          }
          const target = resolveImport(path, spec, fileSet)
          if (target === null) continue
          if (featureLayer === 'domain' && /^infrastructure\//.test(target)) {
            add(path, 'I2', `domain/ imports infrastructure/ (${spec}). ${RULES.I2}`)
            break
          }
          const targetMatch = /^features\/([^/]+)\/(domain|data|stores|hooks|ui|screens)\//.exec(target)
          if (targetMatch !== null && targetMatch[1] === featureName && intraForbidden.has(targetMatch[2])) {
            add(path, 'I2', `${featureLayer}/ imports ${targetMatch[2]}/ (${spec}) within features/${featureName}. ${RULES.I2}`)
            break
          }
        }
      }
    }

    // I3: business modules must not depend on features/admin (only app/, routes/ and features/admin itself may import it)
    if (top === 'features' && segments[1] !== 'admin') {
      for (const [, spec] of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) {
        const target = resolveImport(path, spec, fileSet)
        if (target !== null && /^features\/admin(?:\/|$)/.test(target)) {
          add(path, 'I3', `imports features/admin (${spec}). ${RULES.I3}`)
          break
        }
      }
    }

    // I1: layer direction
    const forbidden = /\.gen\.ts$/.test(file) ? undefined : FORBIDDEN[top]
    if (forbidden !== undefined) {
      for (const [, spec] of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) {
        const target = resolveImport(path, spec, fileSet)
        if (target === null) continue
        const layer = layerOf(target)
        if (forbidden.includes(layer) && layer !== top) {
          add(path, 'I1', `imports ${layer}/ (${spec}), which is a layer above or beside it. ${RULES.I1}`)
          break
        }
      }
    }
  }

  // F3: every feature has an index.ts
  const features = new Set(paths.filter((path) => path.startsWith('features/') && path.split('/').length > 2).map((path) => path.split('/')[1]))
  for (const feature of features) if (!fileSet.has(`features/${feature}/index.ts`)) add(`features/${feature}`, 'F3')
  return out
}

/** Rules that were clean when they were added: a baseline entry for one of them excuses nothing. */
const NO_BASELINE = new Set(['BK1'])

/**
 * Splits the violations against the baseline ({ RULE: [path, ...] }).
 * `fresh` fails the check; `fixed` are baseline entries that no longer violate (the list may only shrink).
 */
export function compareToBaseline(violations, baseline) {
  const key = (rule, path) => `${rule} ${path}`
  const listed = new Set(
    Object.entries(baseline).flatMap(([rule, paths]) => (Array.isArray(paths) && !NO_BASELINE.has(rule) ? paths.map((path) => key(rule, path)) : [])),
  )
  const current = new Set(violations.map(({ rule, path }) => key(rule, path)))
  return {
    fresh: violations.filter(({ rule, path }) => !listed.has(key(rule, path))),
    fixed: [...listed].filter((entry) => !current.has(entry)).map((entry) => ({ rule: entry.split(' ')[0], path: entry.slice(entry.indexOf(' ') + 1) })),
    grandfathered: violations.filter(({ rule, path }) => listed.has(key(rule, path))).length,
  }
}

function listFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules') return []
    const path = join(directory, entry.name)
    return entry.isDirectory() ? listFiles(path) : [path]
  })
}

function violationsOfRepo() {
  const paths = listFiles(SRC_DIR).map((file) => relative(SRC_DIR, file).split(sep).join('/'))
  const others = ['supabase', 'powersync', 'scripts', 'docs']
    .filter((directory) => existsSync(join(ROOT, directory)))
    .flatMap((directory) => listFiles(join(ROOT, directory)))
    .map((file) => relative(ROOT, file).split(sep).join('/'))
  return [...checkStructure(paths, (path) => readFileSync(join(SRC_DIR, path), 'utf8')), ...checkRepoFiles(others, (path) => readFileSync(join(ROOT, path), 'utf8'))]
}

function toBaseline(violations) {
  const baseline = {}
  for (const { rule, path } of violations) (baseline[rule] ??= []).push(path)
  for (const rule of Object.keys(baseline)) baseline[rule].sort()
  return Object.fromEntries(Object.entries(baseline).sort(([a], [b]) => a.localeCompare(b)))
}

const writeBaseline = (baseline) => writeFileSync(BASELINE_FILE, `${JSON.stringify(baseline, null, 2)}\n`)

function main(argv) {
  const violations = violationsOfRepo()

  if (argv.includes('--list')) {
    for (const rule of Object.keys(RULES)) {
      const list = violations.filter((violation) => violation.rule === rule)
      console.log(`${rule}  ${list.length}  ${RULES[rule]}`)
      for (const { path } of list) console.log(`      ${path}`)
    }
    return 0
  }
  if (argv.includes('--init-baseline')) {
    if (existsSync(BASELINE_FILE)) {
      console.error('The baseline exists. It can only shrink: use --shrink-baseline.')
      return 1
    }
    writeBaseline(toBaseline(violations))
    console.log(`Wrote ${BASELINE_FILE} (${violations.length} entries).`)
    return 0
  }

  const baseline = existsSync(BASELINE_FILE) ? JSON.parse(readFileSync(BASELINE_FILE, 'utf8')) : {}
  const { fresh, fixed, grandfathered } = compareToBaseline(violations, baseline)

  if (argv.includes('--shrink-baseline')) {
    const gone = new Set(fixed.map(({ rule, path }) => `${rule} ${path}`))
    const shrunk = Object.fromEntries(
      Object.entries(baseline)
        .map(([rule, paths]) => [rule, Array.isArray(paths) ? paths.filter((path) => !gone.has(`${rule} ${path}`)) : paths])
        .filter(([, paths]) => !Array.isArray(paths) || paths.length > 0),
    )
    writeBaseline(shrunk)
    console.log(`Removed ${fixed.length} fixed entr${fixed.length === 1 ? 'y' : 'ies'} from the baseline.`)
    return fresh.length > 0 ? 1 : 0
  }

  for (const { path, rule, message } of fresh) console.error(`${path}\n  [${rule}] ${message}`)
  for (const { path, rule } of fixed) console.error(`${path}\n  [${rule}] fixed: remove it from scripts/structure-baseline.json (node scripts/check-structure.mjs --shrink-baseline)`)
  if (fresh.length > 0 || fixed.length > 0) {
    console.error(`\ncheck-structure: ${fresh.length} new violation(s), ${fixed.length} fixed entr${fixed.length === 1 ? 'y' : 'ies'} left in the baseline. Rules: .claude/skills/folder-architecture/SKILL.md`)
    return 1
  }
  console.log(`check-structure: OK (${grandfathered} known violation(s) in the baseline, none new)`)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)))
