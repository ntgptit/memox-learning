import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const SOURCE = fileURLToPath(new URL('../../../../packages/srs-reminder/src/', import.meta.url))
const COPY = fileURLToPath(new URL('./engine/', import.meta.url))

const files = (directory: string) => readdirSync(directory).filter((name) => name.endsWith('.ts')).sort()

describe('the reminder engine copied into the Edge Function', () => {
  it('is byte for byte the shared package (node scripts/sync-srs-reminder-engine.mjs)', () => {
    expect(files(COPY)).toEqual(files(SOURCE))
    for (const name of files(SOURCE)) expect(readFileSync(`${COPY}${name}`, 'utf8'), name).toBe(readFileSync(`${SOURCE}${name}`, 'utf8'))
  })
})
