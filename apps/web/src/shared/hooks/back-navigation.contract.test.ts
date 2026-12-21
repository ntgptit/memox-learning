/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const srcDir = fileURLToPath(new URL('../../', import.meta.url))
const EXEMPT = [`${sep}features${sep}admin${sep}`, `${sep}app${sep}admin${sep}`, `${sep}app${sep}dev${sep}`]
const TO_ADMIN_SITE = /navigate\(\{ to: '\/admin(?:[/']|$)/
const BACK_VIA_NAVIGATE = /(?:onBack|onExit)=\{\(\) => void navigate\(|const (?:back|leave|up|home|list) = (?:async )?\(\) => (?:\([^)]*\) => )?void navigate\(/

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : sourceFiles(path)
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) && entry.name !== 'routeTree.gen.ts' ? [path] : []
  })
}

describe('back navigation', () => {
  it('no screen outside the admin site sends Back to a fixed route', () => {
    const offenders = sourceFiles(srcDir)
      .filter((file) => !EXEMPT.some((part) => file.includes(part)))
      .flatMap((file) =>
        readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, index) => (BACK_VIA_NAVIGATE.test(line) && !TO_ADMIN_SITE.test(line) ? [`${relative(srcDir, file)}:${index + 1}: ${line.trim()}`] : [])),
      )
    expect(offenders, 'Back must use useGoBack(); see shared/hooks/use-go-back.ts').toEqual([])
  })

  it('the pattern catches the shape of the reported bug', () => {
    expect(BACK_VIA_NAVIGATE.test("<SettingsTopicFrame onBack={() => void navigate({ to: '/settings' })}>")).toBe(true)
    expect(BACK_VIA_NAVIGATE.test("  const back = () => void navigate({ to: '/teach' })")).toBe(true)
    expect(BACK_VIA_NAVIGATE.test("  const back = () => goBack({ to: '/teach' })")).toBe(false)
    expect(BACK_VIA_NAVIGATE.test("onOpen={(deckId) => void navigate({ to: '/decks/$deckId', params: { deckId } })}")).toBe(false)
  })

  it('exempts a Back to an admin site page only', () => {
    expect(TO_ADMIN_SITE.test("  const back = () => void navigate({ to: '/admin/users' })")).toBe(true)
    expect(TO_ADMIN_SITE.test("onBack={() => void navigate({ to: '/admin' })}")).toBe(true)
    expect(TO_ADMIN_SITE.test("  const back = () => void navigate({ to: '/administration' })")).toBe(false)
    expect(TO_ADMIN_SITE.test("  const back = () => void navigate({ to: '/teach' })")).toBe(false)
  })
})
