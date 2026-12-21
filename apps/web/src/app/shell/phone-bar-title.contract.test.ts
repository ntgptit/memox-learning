/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { MESSAGES, type MessageId } from '@/l10n/messages'

import type { NavPageId } from '../router'

import { areaOfPage, LEARNER_AREAS, PAGE_TITLE } from './nav-map'

const srcDir = fileURLToPath(new URL('../../', import.meta.url))
const ROUTE_DIRS = [join(srcDir, 'routes', '_app'), join(srcDir, 'routes', '_admin', 'admin')]

function routeFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return routeFiles(path)
    return entry.name.endsWith('.tsx') && !entry.name.endsWith('.test.tsx') ? [path] : []
  })
}

function resolveSource(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/') ? join(srcDir, specifier.slice(2)) : resolve(dirname(from), specifier)
  return ['.tsx', '.ts'].map((extension) => base + extension).find((candidate) => existsSync(candidate)) ?? null
}

function screenSources(routeFile: string): string[] {
  const imports = (file: string, pattern: RegExp) => [...readFileSync(file, 'utf8').matchAll(pattern)].flatMap((match) => resolveSource(file, match[1] ?? '') ?? [])
  const screens = imports(routeFile, /from '(@\/(?:features\/[^']+\/screens\/[^']+|app\/[^']+))'/g)
  const nested = screens.flatMap((screen) => [...imports(screen, /from '(\.\/[^']+)'/g), ...imports(screen, /from '(@\/features\/[^']+\/screens\/[^']+)'/g)])
  return [routeFile, ...screens, ...nested]
}

function itemPages(): string[] {
  return ROUTE_DIRS.flatMap(routeFiles).filter((file) => {
    if (!relative(srcDir, file).includes('$')) return false
    const source = readFileSync(file, 'utf8')
    return /component:/.test(source) && !/immersive: true/.test(source)
  })
}

function namesItself(source: string): boolean {
  const title = /staticData: \{[^}]*\btitle: '([^']+)'/.exec(source)?.[1] as MessageId | undefined
  if (title === undefined) return false
  const nav = /staticData: \{[^}]*\bnav: '([^']+)'/.exec(source)?.[1] as NavPageId | undefined
  if (nav === undefined) return true
  const words = (id: MessageId) => MESSAGES.vi[id]
  const area = LEARNER_AREAS.find((candidate) => candidate.id === areaOfPage(nav))
  return words(title) !== words(PAGE_TITLE[nav]) && (area === undefined || words(title) !== words(area.label))
}

describe('phone bar title', () => {
  it('every item page names itself: a staticData.title on the route or a useFrameTitle call in its screen', () => {
    const pages = itemPages()
    expect(pages.length).toBeGreaterThan(20)
    const unnamed = pages.filter((file) => {
      if (namesItself(readFileSync(file, 'utf8'))) return false
      return !screenSources(file).some((source) => /\buseFrameTitle\(/.test(readFileSync(source, 'utf8')))
    })
    expect(unnamed.map((file) => relative(srcDir, file))).toEqual([])
  })
})
