/// <reference types="node" />
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

const seed = readFileSync(new URL('../../../../../supabase/migrations/20261212150000_seed_reference_catalogues.sql', import.meta.url), 'utf8')

function tuples(block: string): string[][] {
  return [...block.matchAll(/\(([^)]*)\)/g)].map((match) => (match[1] ?? '').split(',').map((cell) => cell.trim().replace(/^'|'$/g, '')))
}

function rows(table: string): string[][] {
  const block = new RegExp(`insert into public\\.${table}\\s*\\([^)]*\\)\\s*values([\\s\\S]*?)on conflict`, 'i').exec(seed)?.[1]
  if (block === undefined) throw new Error(`the seed migration has no insert for ${table}`)
  return tuples(block)
}

function languageGenderCodes(): string[][] {
  const block = /insert into public\.language_genders[\s\S]*?from \(values([\s\S]*?)\) as v\(language_code, gender_code\)/i.exec(seed)?.[1]
  if (block === undefined) throw new Error('the seed migration has no insert for language_genders')
  return tuples(block)
}

const column = (table: string, index: number) => rows(table).map((row) => row[index] ?? '')

describe('reference data in the seed migration (WBS 2.8)', () => {
  it('has unique ids and codes, and a short label for every gender and part of speech', () => {
    for (const table of ['genders', 'parts_of_speech']) {
      for (const index of [0, 1, 2]) {
        const values = column(table, index)
        expect(values.every((value) => value !== '')).toBe(true)
        expect(new Set(values).size).toBe(values.length)
      }
    }
    expect(rows('genders')).toHaveLength(9)
    expect(rows('parts_of_speech')).toHaveLength(11)
  })

  it('lists Korean as a left-to-right language of the catalogue', () => {
    const korean = rows('languages').find((row) => row[1] === 'ko')
    expect(korean).toBeDefined()
    expect(korean?.[0]).toBe('5')
    expect(korean).toContain('ltr')
    expect(new Set(column('languages', 0)).size).toBe(rows('languages').length)
    expect(new Set(column('languages', 1)).size).toBe(rows('languages').length)
  })

  it('gives languages only genders and languages that exist in the seed, by code', () => {
    const languages = new Set(column('languages', 1))
    const genders = new Set(column('genders', 1))
    const pairs = languageGenderCodes()
    expect(pairs.map((pair) => pair.join('-')).sort()).toEqual(['ar-feminine', 'ar-masculine'])
    for (const [languageCode = '', genderCode = ''] of pairs) {
      expect(languages.has(languageCode), `language ${languageCode}`).toBe(true)
      expect(genders.has(genderCode), `gender ${genderCode}`).toBe(true)
    }
  })

  it('names the five study games the app has code for, in play order', () => {
    expect(column('study_games', 1)).toEqual(['review', 'match', 'guess', 'recall', 'fill'])
  })
})
