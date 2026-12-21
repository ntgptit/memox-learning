#!/usr/bin/env node
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
export const ENGINE_SOURCE = join(ROOT, 'packages/srs-reminder/src')
export const ENGINE_COPY = join(ROOT, 'supabase/functions/srs-reminders/core/engine')

export function engineFiles(directory) {
  return readdirSync(directory).filter((name) => name.endsWith('.ts') && !name.endsWith('.test.ts')).sort()
}

export function engineDrift() {
  const source = engineFiles(ENGINE_SOURCE)
  let copy = []
  try {
    copy = engineFiles(ENGINE_COPY)
  } catch {
    copy = []
  }
  const drift = []
  for (const name of new Set([...source, ...copy])) {
    if (!source.includes(name)) drift.push(`${name}: only in the copy`)
    else if (!copy.includes(name)) drift.push(`${name}: missing from the copy`)
    else if (!readFileSync(join(ENGINE_SOURCE, name)).equals(readFileSync(join(ENGINE_COPY, name)))) drift.push(`${name}: differs`)
  }
  return drift
}

function sync() {
  rmSync(ENGINE_COPY, { recursive: true, force: true })
  mkdirSync(ENGINE_COPY, { recursive: true })
  for (const name of engineFiles(ENGINE_SOURCE)) copyFileSync(join(ENGINE_SOURCE, name), join(ENGINE_COPY, name))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const drift = engineDrift()
    if (drift.length > 0) {
      console.error(`The Edge Function copy of the reminder engine is out of date (run node scripts/sync-srs-reminder-engine.mjs):\n${drift.join('\n')}`)
      process.exit(1)
    }
    console.log('srs-reminder engine copy: in sync')
  } else {
    sync()
    console.log(`copied ${engineFiles(ENGINE_SOURCE).length} files to supabase/functions/srs-reminders/core/engine`)
  }
}
