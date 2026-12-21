/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../../../../../../', import.meta.url))
const messages = readFileSync(join(root, 'apps/web/src/l10n/messages/notifications.ts'), 'utf8')
const viSource = messages.includes('export const en') ? messages.slice(0, messages.indexOf('export const en')) : messages
const READS_BY_KIND = new Map<string, Set<string>>()
for (const match of viSource.matchAll(/'notification\.((?:class|org|exam|wallet|study|admin|account)\.[a-z_]+)':\s*'((?:[^'\\]|\\.)*)'/g)) {
  const names = new Set([...(match[2] ?? '').matchAll(/\{\s*([a-z_][a-z0-9_]*)\s*[,}]/g)].map((name) => name[1] ?? ''))
  names.delete('count')
  READS_BY_KIND.set(match[1] ?? '', names)
}

function sqlFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? sqlFiles(join(dir, entry.name)) : entry.name.endsWith('.sql') ? [join(dir, entry.name)] : []))
}

function closing(text: string, start: number): number {
  let depth = 0
  let quoted = false
  for (let i = start; i < text.length; i += 1) {
    const char = text[i]
    if (char === "'") quoted = !quoted
    else if (!quoted && char === '(') depth += 1
    else if (!quoted && char === ')' && --depth === 0) return i + 1
  }
  return text.length
}

function topLevel(text: string): string[] {
  const parts: string[] = []
  let depth = 0
  let quoted = false
  let current = ''
  for (const char of text) {
    if (char === "'") quoted = !quoted
    if (!quoted && (char === '(' || char === '[')) depth += 1
    if (!quoted && (char === ')' || char === ']')) depth -= 1
    if (!quoted && depth === 0 && char === ',') {
      parts.push(current.trim())
      current = ''
    } else current += char
  }
  return [...parts, current.trim()]
}

const quotedKeys = (build: string): string[] => topLevel(build.slice(build.indexOf('(') + 1, build.lastIndexOf(')'))).filter((_, index) => index % 2 === 0).map((key) => key.replace(/^'|'$/g, ''))

const schemas = join(root, 'supabase/schemas')
const files = sqlFiles(schemas)
const helper = readFileSync(files.find((file) => file.endsWith('fc_notifications_get_assignment_payload.sql')) ?? '', 'utf8')
const ASSIGNMENT_KEYS = quotedKeys(helper.slice(helper.indexOf('jsonb_build_object'), closing(helper, helper.indexOf('jsonb_build_object('))))

function payloadKeys(expression: string): string[] | null {
  const keys: string[] = []
  for (const part of expression.split('||').map((piece) => piece.trim())) {
    if (part.startsWith('jsonb_build_object')) keys.push(...quotedKeys(part))
    else if (part.startsWith('public.fc_notifications_get_assignment_payload') || part === 'v_payload') keys.push(...ASSIGNMENT_KEYS)
    else return null
  }
  return keys
}

const EMITTERS = new Map<string, { file: string; keys: string[] }[]>()
const UNRESOLVED: string[] = []
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  for (const match of text.matchAll(/fc_notifications_create_notification\s*\(/g)) {
    const open = (match.index ?? 0) + match[0].length - 1
    const args = topLevel(text.slice(open + 1, closing(text, open) - 1))
    const kind = /^'([a-z]+\.[a-z_]+)'$/.exec(args[1] ?? '')?.[1]
    if (kind === undefined) continue
    const keys = payloadKeys(args[2] ?? '')
    if (keys === null) UNRESOLVED.push(`${kind} in ${file.split('/').pop()}: ${(args[2] ?? '').slice(0, 50)}`)
    else EMITTERS.set(kind, [...(EMITTERS.get(kind) ?? []), { file: file.split('/').pop() ?? '', keys }])
  }
}

describe('notification payload contract (SQL emitter and client wording)', () => {
  it('finds the emitters this test reads (so it cannot pass by reading nothing)', () => {
    expect(READS_BY_KIND.size).toBe(29)
    expect(EMITTERS.size).toBeGreaterThanOrEqual(15)
    expect(ASSIGNMENT_KEYS).toContain('class_name')
  })

  it('has a payload key for every name the client wording reads', () => {
    const missing: string[] = []
    for (const [kind, emitters] of EMITTERS) {
      const reads = READS_BY_KIND.get(kind)
      if (reads === undefined) continue
      for (const emitter of emitters) for (const name of reads) if (!emitter.keys.includes(name)) missing.push(`${kind}: the line reads {${name}}, ${emitter.file} sends [${emitter.keys.join(', ')}]`)
    }
    expect(missing).toEqual([])
  })

  it('understands every payload expression (an unknown helper must be added to this test, not skipped)', () => {
    expect(UNRESOLVED).toEqual([])
  })
})
