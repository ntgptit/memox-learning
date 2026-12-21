import { collectEbookDocumentIds, migrateEbookDocument } from '@memox/ebook-templates/schema'

export function historicalDeletedIds(revisionDocumentsNewestFirst: readonly unknown[]): Set<string> {
  const parsedIds = revisionDocumentsNewestFirst.map((raw) => {
    const migrated = migrateEbookDocument(raw, { tolerateUnknownBlocks: true })
    return migrated.ok ? collectEbookDocumentIds(migrated.document) : null
  })
  const latest = parsedIds[0] ?? null
  const deleted = new Set<string>()
  for (const ids of parsedIds.slice(1)) {
    if (ids === null) continue
    for (const id of ids) {
      if (latest === null || !latest.has(id)) deleted.add(id)
    }
  }
  return deleted
}
