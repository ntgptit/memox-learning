/// <reference types="node" />
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, posix, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const srcDir = fileURLToPath(new URL('./', import.meta.url))
const baselineFile = join(srcDir, 'architecture-baseline.json')
const updateBaseline = process.env.UPDATE_ARCHITECTURE_BASELINE === '1'

interface Baseline {
  deepImports: Record<string, number>
  featureCycleEdges: string[]
  inlineSqlLines: Record<string, number>
}

const emptyBaseline: Baseline = { deepImports: {}, featureCycleEdges: [], inlineSqlLines: {} }

function readBaseline(): Baseline {
  try {
    return { ...emptyBaseline, ...(JSON.parse(readFileSync(baselineFile, 'utf8')) as Partial<Baseline>) }
  } catch {
    return emptyBaseline
  }
}

const skippedFile = /(\.test\.(ts|tsx)|routeTree\.gen\.ts)$/

function collectSourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : collectSourceFiles(path)
    return /\.(ts|tsx)$/.test(entry.name) && !skippedFile.test(entry.name) ? [path] : []
  })
}

const files = collectSourceFiles(srcDir).map((path) => ({ rel: relative(srcDir, path).split(sep).join('/'), text: readFileSync(path, 'utf8') }))

function unitOf(rel: string): string {
  const [top = '', second] = rel.split('/')
  return top === 'features' && second !== undefined ? second : top
}

const importPattern = /(?:\bfrom\s+|\bimport\(\s*)'([^']+)'/g

function targetOf(rel: string, specifier: string): string | null {
  if (specifier.startsWith('@/')) return specifier.slice(2)
  if (!specifier.startsWith('.')) return null
  return posix.normalize(posix.join(posix.dirname(rel), specifier))
}
const featureInternals = new Set(['data', 'components', 'hooks', 'screens', 'stores', 'domain'])

interface FeatureImport {
  from: string
  to: string
  sub: string | undefined
}

const featureImports: FeatureImport[] = files.flatMap(({ rel, text }) =>
  [...text.matchAll(importPattern)].flatMap((match) => {
    const target = targetOf(rel, match[1] ?? '')
    const [top, feature, sub] = target?.split('/') ?? []
    if (top !== 'features' || feature === undefined) return []
    return [{ from: unitOf(rel), to: feature, sub }]
  }).filter((found) => found.from !== found.to),
)

function countBy<T>(items: readonly T[], key: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const item of items) counts[key(item)] = (counts[key(item)] ?? 0) + 1
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)))
}

function deepImports(): Record<string, number> {
  const deep = featureImports.filter(
    (found) => found.sub !== undefined && featureInternals.has(found.sub) && !((found.from === 'app' || found.from === 'routes') && found.sub === 'screens'),
  )
  return countBy(deep, (found) => `${found.from}->${found.to}`)
}

function featureCycleEdges(): string[] {
  const features = new Set(files.filter(({ rel }) => rel.startsWith('features/')).map(({ rel }) => unitOf(rel)))
  const graph = new Map<string, Set<string>>()
  for (const found of featureImports) {
    if (!features.has(found.from) || !features.has(found.to)) continue
    graph.set(found.from, (graph.get(found.from) ?? new Set()).add(found.to))
  }
  const reaches = (start: string, goal: string): boolean => {
    const seen = new Set<string>()
    const stack = [start]
    while (stack.length > 0) {
      const node = stack.pop() as string
      if (node === goal) return true
      if (seen.has(node)) continue
      seen.add(node)
      stack.push(...(graph.get(node) ?? []))
    }
    return false
  }
  return [...graph.entries()].flatMap(([from, targets]) => [...targets].filter((to) => reaches(to, from)).map((to) => `${from}->${to}`)).sort()
}

function inlineSqlLines(): Record<string, number> {
  const inline = /['"`](?:SELECT|INSERT|UPDATE|DELETE|WITH) /
  const counts: Record<string, number> = {}
  for (const { rel, text } of files) {
    if (!/^(features|infrastructure)\//.test(rel) || /statements\.ts$/.test(rel)) continue
    const lines = text.split('\n').filter((line) => inline.test(line)).length
    if (lines > 0) counts[rel] = lines
  }
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)))
}

function compareCounts(actual: Record<string, number>, baseline: Record<string, number>): { worse: string[]; stale: string[] } {
  const keys = new Set([...Object.keys(actual), ...Object.keys(baseline)])
  const worse: string[] = []
  const stale: string[] = []
  for (const key of keys) {
    const now = actual[key] ?? 0
    const before = baseline[key] ?? 0
    if (now > before) worse.push(`${key}: ${before} -> ${now}`)
    if (now < before) stale.push(`${key}: baseline ${before}, now ${now}`)
  }
  return { worse, stale }
}

const baseline = readBaseline()
const actual: Baseline = { deepImports: deepImports(), featureCycleEdges: featureCycleEdges(), inlineSqlLines: inlineSqlLines() }

describe('architecture guard', () => {
  it('finds the sources it scans (guards against a silently empty scan)', () => {
    expect(files.length).toBeGreaterThan(300)
    expect(featureImports.length).toBeGreaterThan(100)
  })

  if (updateBaseline) {
    it('rewrites the baseline', () => {
      writeFileSync(baselineFile, `${JSON.stringify(actual, null, 2)}\n`)
    })
    return
  }

  it('adds no import into the inside of another feature (A1: use its index.ts)', () => {
    const { worse, stale } = compareCounts(actual.deepImports, baseline.deepImports)
    expect(worse, 'new or more imports into another feature').toEqual([])
    expect(stale, 'fewer than the baseline: run with UPDATE_ARCHITECTURE_BASELINE=1').toEqual([])
  })

  it('adds no import cycle between features (A2)', () => {
    const added = actual.featureCycleEdges.filter((edge) => !baseline.featureCycleEdges.includes(edge))
    const removed = baseline.featureCycleEdges.filter((edge) => !actual.featureCycleEdges.includes(edge))
    expect(added, 'imports that close a cycle between features').toEqual([])
    expect(removed, 'no longer on a cycle: run with UPDATE_ARCHITECTURE_BASELINE=1').toEqual([])
  })

  it('keeps the router out of the learner features (A13: app/*-pages.tsx hands them callbacks)', () => {
    const learnerFeature = /^features\/(decks|cards|study|srs|autoplay|import|stats|preferences|languages|audio)\//
    const offenders = files.filter(({ rel, text }) => learnerFeature.test(rel) && /from\s+'@tanstack\/react-router'/.test(text)).map(({ rel }) => rel)
    expect(offenders).toEqual([])
  })

  it('keeps the spreadsheet libraries in infrastructure/spreadsheet (A16: flows describe tables, they do not parse files)', () => {
    const library = /(?:from\s+|import\(\s*)'(?:papaparse|xlsx|read-excel-file)(?:\/[^']*)?'/
    const offenders = files.filter(({ rel, text }) => !rel.startsWith('infrastructure/spreadsheet/') && library.test(text)).map(({ rel }) => rel)
    expect(offenders).toEqual([])
  })

  it('keeps Capacitor in infrastructure/capacitor (WBS 6.2: the web build must not depend on where it runs)', () => {
    const library = /(?:from\s+|import\(\s*)'(?:@capacitor\/[^']+|capacitor-native-settings)'/
    const offenders = files.filter(({ rel, text }) => !rel.startsWith('infrastructure/capacitor/') && library.test(text)).map(({ rel }) => rel)
    expect(offenders).toEqual([])
  })

  it('keeps every Capacitor package on the major of @capacitor/core (WBS-SRS-COM-001: a plugin for another major does not merge)', () => {
    const manifest = JSON.parse(readFileSync(join(srcDir, '..', 'package.json'), 'utf8')) as Record<string, Record<string, string> | undefined>
    const versions = { ...manifest.dependencies, ...manifest.devDependencies }
    const major = (range: string) => /\d+/.exec(range)?.[0]
    const core = major(versions['@capacitor/core'] ?? '')
    const capacitorPackages = Object.entries(versions).filter(([name]) => name.startsWith('@capacitor/'))
    expect(capacitorPackages.length).toBeGreaterThan(1)
    expect(capacitorPackages.filter(([, range]) => major(range) !== core)).toEqual([])
  })

  it('removes the permissions plugins merge into the Android app but it does not need (no exact alarms, no biometric unlock)', () => {
    const manifest = readFileSync(join(srcDir, '..', 'android', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8')
    for (const permission of ['SCHEDULE_EXACT_ALARM', 'USE_BIOMETRIC', 'USE_FINGERPRINT']) {
      expect(manifest).toContain(`<uses-permission android:name="android.permission.${permission}" tools:node="remove" />`)
    }
    expect(manifest).not.toMatch(/USE_EXACT_ALARM/)
  })

  it('keeps business modules independent from features/admin (ARC-02 / I3)', () => {
    const offenders = featureImports.filter((found) => found.to === 'admin' && found.from !== 'app' && found.from !== 'routes')
    expect(offenders, 'business modules must not import features/admin; move shared helpers to shared/ or infrastructure/ and auth roles to features/auth/').toEqual([])
  })

  it('adds no inline SQL to repositories (A5: use data/sql/*.sql + statements.ts)', () => {
    const { worse, stale } = compareCounts(actual.inlineSqlLines, baseline.inlineSqlLines)
    expect(worse, 'new or more inline SQL lines').toEqual([])
    expect(stale, 'fewer than the baseline: run with UPDATE_ARCHITECTURE_BASELINE=1').toEqual([])
  })
})
