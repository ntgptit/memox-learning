#!/usr/bin/env node
// Checks that every component of apps/web/src/components/ui is shown on the /dev page (shadcn-rules SC39, SC44): a component counts as shown when a
// file of apps/web/src/app/dev imports it (`@/components/ui/<name>`). Same check as the official shadcn skill's showcase-coverage.mjs, for this repo's
// paths. Also every object of shared/ui/objects and shared/ui/illustration (24.2a) that shared/ui/index.ts exports: each is drawn as a JSX element on
// /dev (the clay parts and the thirty pictures of the illustration set are drawn through CoverIllustration, 24.N4).
// Runs in `pnpm lint` of apps/web.
//   node scripts/showcase-coverage.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const UI_DIR = join(ROOT, 'apps/web/src/components/ui')
const SHOWCASE_DIR = join(ROOT, 'apps/web/src/app/dev')
const SHARED_UI_INDEX = join(ROOT, 'apps/web/src/shared/ui/index.ts')
const OBJECT_DIRS = ['apps/web/src/shared/ui/objects', 'apps/web/src/shared/ui/illustration'].map((dir) => join(ROOT, dir))

/** The component names of the files of components/ui (a .tsx or .ts file is one component). */
export function componentsOf(fileNames) {
  return fileNames.filter((name) => ['.tsx', '.ts'].includes(extname(name)) && !/\.test\.tsx?$/.test(name)).map((name) => basename(name, extname(name))).sort()
}

/** The components no showcase source imports. */
export function missingComponents(components, sources) {
  const text = sources.join('\n')
  return components.filter((name) => !new RegExp(`['"]@/components/ui/${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]`).test(text))
}

/** The components a shared/ui object file exports: `export function Name`, capitalised (types, constants and helpers are not drawn). */
export function objectsOf(source) {
  return [...source.matchAll(/^export function ([A-Z]\w*)/gm)].map((match) => match[1])
}

/** The objects that are part of shared/ui's public API (named in an `export { … }` of shared/ui/index.ts); parts used only inside them are not. */
export function publicObjects(objects, indexSource) {
  const exported = new Set([...indexSource.matchAll(/export\s*\{([^}]*)\}/g)].flatMap((match) => match[1].split(',').map((name) => name.trim()).filter((name) => !name.startsWith('type '))))
  return objects.filter((name) => exported.has(name))
}

/** The objects no showcase source draws as a JSX element (`<Name` followed by a space, `>` or `/`). */
export function missingObjects(objects, sources) {
  const text = sources.join('\n')
  return objects.filter((name) => !new RegExp(`<${name}[\\s/>]`).test(text))
}

function walk(path) {
  if (!existsSync(path)) return []
  if (statSync(path).isFile()) return [path]
  return readdirSync(path).flatMap((entry) => walk(join(path, entry)))
}

function main() {
  const components = componentsOf(existsSync(UI_DIR) ? readdirSync(UI_DIR) : [])
  const sources = walk(SHOWCASE_DIR).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file)).map((file) => readFileSync(file, 'utf8'))
  const missing = missingComponents(components, sources)
  const objectFiles = OBJECT_DIRS.flatMap(walk).filter((file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'))
  const objects = publicObjects(
    objectFiles.flatMap((file) => objectsOf(readFileSync(file, 'utf8'))),
    existsSync(SHARED_UI_INDEX) ? readFileSync(SHARED_UI_INDEX, 'utf8') : '',
  )
  const missingObjectNames = missingObjects(objects, sources)
  if (missing.length > 0 || missingObjectNames.length > 0) {
    if (missing.length > 0) console.error(`showcase-coverage: ${components.length - missing.length}/${components.length} components on /dev. Missing: ${missing.join(', ')} (add each to apps/web/src/app/dev, shadcn-rules SC44).`)
    if (missingObjectNames.length > 0) console.error(`showcase-coverage: ${objects.length - missingObjectNames.length}/${objects.length} objects of shared/ui on /dev. Missing: ${missingObjectNames.join(', ')} (draw each in apps/web/src/app/dev, SC44).`)
    return 1
  }
  console.log(`showcase-coverage: OK (${components.length}/${components.length} components of components/ui, ${objects.length}/${objects.length} objects of shared/ui on /dev)`)
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main())
