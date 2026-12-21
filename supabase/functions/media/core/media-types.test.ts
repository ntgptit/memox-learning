import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { EXTENSIONS_BY_FORMAT, isExtensionOf, isMimeTypeOf, isServableMimeType, MIME_TYPES_BY_FORMAT } from './media-types.ts'

const MIGRATION = fileURLToPath(new URL('../../../migrations/20261212220000_create_fc_media_admin_media_rules.sql', import.meta.url))

/** The values of `column` each format allows in the table check `constraint`. */
function checkOfMigration(constraint: string, column: string): Record<string, string[]> {
  const sql = readFileSync(MIGRATION, 'utf8')
  const check = new RegExp(`ADD CONSTRAINT ${constraint} CHECK \\(([\\s\\S]*?)\\n\\);`).exec(sql)?.[1] ?? ''
  const allowed: Record<string, string[]> = {}
  for (const match of check.matchAll(new RegExp(`WHEN '([a-z0-9]+)' THEN ${column} (?:= '([^']+)'|IN \\(([^)]*)\\))`, 'g'))) {
    const format = match[1] ?? ''
    allowed[format] = match[2] !== undefined ? [match[2]] : [...(match[3] ?? '').matchAll(/'([^']+)'/g)].map((value) => value[1] ?? '')
  }
  return allowed
}

describe('MIME types by checked format', () => {
  it('match the table check of the database', () => {
    const fromSql = checkOfMigration('media_type_rules_mime_matches_format', 'mime_type')
    expect(Object.keys(fromSql).sort()).toEqual(Object.keys(MIME_TYPES_BY_FORMAT).sort())
    for (const [format, types] of Object.entries(MIME_TYPES_BY_FORMAT)) expect(fromSql[format]).toEqual([...types])
  })

  it('accept a type only for the format it really is', () => {
    expect(isMimeTypeOf('image/png', 'png')).toBe(true)
    expect(isMimeTypeOf('audio/x-wav', 'wav')).toBe(true)
    expect(isMimeTypeOf('image/png', 'jpeg')).toBe(false)
    expect(isMimeTypeOf('text/html', 'png')).toBe(false)
    expect(isMimeTypeOf('image/svg+xml', 'png')).toBe(false)
  })

  it('serve no type a browser would run as a page or a program', () => {
    for (const type of ['text/html', 'image/svg+xml', 'application/javascript', 'application/xhtml+xml', 'application/x-msdownload', 'text/xml', 'IMAGE/PNG']) expect(isServableMimeType(type)).toBe(false)
    for (const type of ['image/png', 'audio/mpeg', 'video/webm', 'application/pdf']) expect(isServableMimeType(type)).toBe(true)
  })
})

describe('extensions by checked format', () => {
  it('match the table check of the database', () => {
    const fromSql = checkOfMigration('media_type_rules_extension_matches_format', 'extension')
    expect(Object.keys(fromSql).sort()).toEqual(Object.keys(EXTENSIONS_BY_FORMAT).sort())
    for (const [format, extensions] of Object.entries(EXTENSIONS_BY_FORMAT)) expect(fromSql[format]).toEqual([...extensions])
  })

  it('accept an extension only for the format it names', () => {
    expect(isExtensionOf('jpg', 'jpeg')).toBe(true)
    expect(isExtensionOf('jpeg', 'jpeg')).toBe(true)
    expect(isExtensionOf('oga', 'ogg')).toBe(true)
    expect(isExtensionOf('m4a', 'mp4')).toBe(true)
    expect(isExtensionOf('png', 'jpeg')).toBe(false)
    expect(isExtensionOf('mp3', 'wav')).toBe(false)
    for (const extension of ['html', 'js', 'exe', 'svg', 'PNG']) expect(isExtensionOf(extension, 'png')).toBe(false)
  })
})
