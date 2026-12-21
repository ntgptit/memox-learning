import type { SqlDatabase } from '@/shared/lib/sql-database'

import { createLocalReads } from './exam-local-reads'

function mediaIdOf(value: unknown): string | null {
  if (typeof value !== 'object' || value === null) return null
  const id = (value as { media?: unknown }).media
  if (typeof id !== 'object' || id === null) return null
  const found = (id as { id?: unknown }).id
  return typeof found === 'string' && found !== '' ? found : null
}

function listOf(value: unknown, key: string): unknown[] {
  if (typeof value !== 'object' || value === null) return []
  const found = (value as Record<string, unknown>)[key]
  return Array.isArray(found) ? found : []
}

export function snapshotMediaIds(snapshot: unknown): string[] {
  const ids = new Set<string>()
  const add = (value: unknown) => {
    const id = mediaIdOf(value)
    if (id !== null) ids.add(id)
  }
  for (const group of listOf(snapshot, 'groups')) {
    add(group)
    for (const question of listOf(group, 'questions')) {
      add(question)
      for (const option of listOf(question, 'options')) add(option)
    }
  }
  return [...ids]
}

export async function readVersionMediaIds(database: SqlDatabase, versionId: string): Promise<string[]> {
  const content = await createLocalReads(database).content(versionId)
  return content === null ? [] : snapshotMediaIds(content.snapshot)
}
