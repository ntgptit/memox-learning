// Strict schema + migrator guard (Gate 5A): fails when a chapter JSON has any schema error
// or when migrateEbookDocument replaces any block with a placeholder.
// Usage: node tools/ebook-pipeline/strict-schema-guard.mjs <chapter.document.json> [...]
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveRepo } from './books.mjs'

export async function loadKitSchema(repo = resolveRepo()) {
  const pkg = path.join(repo, 'packages', 'ebook-templates', 'src')
  const schemaPath = path.join(pkg, 'core', 'schema', 'index.ts')
  if (!fs.existsSync(schemaPath)) {
    throw new Error(`EBOOK_REPO=${repo} has no packages/ebook-templates/src/core/schema/index.ts.`)
  }
  const schema = await import(pathToFileURL(schemaPath).href)
  await import(pathToFileURL(path.join(pkg, 'volumes', 'registry.ts')).href)
  const volumesDir = path.join(pkg, 'volumes')
  if (fs.existsSync(volumesDir)) {
    for (const seriesEntry of fs.readdirSync(volumesDir, { withFileTypes: true })) {
      if (!seriesEntry.isDirectory()) continue
      const seriesPath = path.join(volumesDir, seriesEntry.name)
      for (const volEntry of fs.readdirSync(seriesPath, { withFileTypes: true })) {
        if (!volEntry.isDirectory()) continue
        const customSchema = path.join(seriesPath, volEntry.name, 'model', 'custom-blocks.schema.ts')
        if (fs.existsSync(customSchema)) await import(pathToFileURL(customSchema).href)
      }
    }
  }
  return schema
}

async function main() {
  const files = process.argv.slice(2).filter((a) => !a.startsWith('-'))
  if (files.length === 0) {
    console.error('Usage: node tools/ebook-pipeline/strict-schema-guard.mjs <chapter.document.json> [...]')
    process.exit(2)
  }
  const { ebookChapterDocumentSchema, migrateEbookDocument } = await loadKitSchema()
  let bad = 0
  for (const file of files) {
    const doc = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    const parsed = ebookChapterDocumentSchema.safeParse(doc)
    const migrated = migrateEbookDocument(doc)
    const replaced = migrated.ok ? (migrated.replacedBlocks ?? []) : []
    if (!parsed.success || !migrated.ok || replaced.length > 0) {
      bad++
      console.error(`FAIL ${file}`)
      if (!parsed.success) {
        for (const issue of parsed.error.issues.slice(0, 15)) console.error(`  schema ${issue.path.join('.')}: ${issue.message}`)
      }
      if (!migrated.ok) console.error(`  migrate ${migrated.reason}: ${(migrated.issues ?? []).slice(0, 10).join('; ')}`)
      if (replaced.length > 0) console.error(`  replacedBlocks: ${replaced.join(', ')}`)
    } else {
      console.log(`OK   ${file} (${parsed.data.pages.length} pages)`)
    }
  }
  if (bad) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error('FAILED:', err?.stack ?? err)
    process.exit(1)
  })
}
