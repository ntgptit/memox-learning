// Strict schema + migrator + custom-block validator & schema-aware media remapper (Gate 5A / deploy preflight).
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
  const registry = await import(pathToFileURL(path.join(pkg, 'volumes', 'registry.ts')).href)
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
  return { ...schema, ...registry }
}

// Validate a chapter document strictly: Zod schema, pure migrator (zero replacedBlocks),
// AND every custom block's volume membership, registration, version, and Zod payload.
export function validateStrictDocument(doc, schema) {
  const errors = []
  const parsed = schema.ebookChapterDocumentSchema.safeParse(doc)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) errors.push(`schema ${issue.path.join('.')}: ${issue.message}`)
    return { ok: false, data: null, errors }
  }
  const migrated = schema.migrateEbookDocument(doc)
  const replaced = migrated.ok ? (migrated.replacedBlocks ?? []) : []
  if (!migrated.ok) errors.push(`migrate ${migrated.reason}: ${(migrated.issues ?? []).join('; ')}`)
  if (replaced.length > 0) errors.push(`replacedBlocks: ${replaced.join(', ')}`)

  for (const page of parsed.data.pages) {
    for (const block of page.blocks) {
      if (block.kind !== 'custom') continue
      const { customTypeId, payloadVersion, data } = block.payload
      if (typeof schema.isCustomTypeIdInVolume === 'function' && !schema.isCustomTypeIdInVolume(customTypeId, parsed.data.templateKey)) {
        errors.push(`CROSS_VOLUME_CUSTOM_TYPE(${block.blockId}): ${customTypeId} does not belong to ${parsed.data.templateKey}`)
        continue
      }
      const check = schema.validateCustomBlockPayload(customTypeId, payloadVersion, data)
      if (check.status === 'unregistered') {
        errors.push(`UNKNOWN_CUSTOM_TYPE(${block.blockId}): ${customTypeId}@v${String(payloadVersion)}`)
      } else if (check.status === 'invalid') {
        errors.push(`INVALID_CUSTOM_PAYLOAD(${block.blockId}): ${check.issues.join('; ')}`)
      }
    }
  }
  return { ok: errors.length === 0, data: parsed.data, errors }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Schema-aware media remapper: rewrites ONLY the exact non-custom media fields that
// extractMediaAssetIds() and the SQL publish guard recognize (never opaque custom.payload.data or unknown metadata).
export function remapDocumentMedia(doc, resolveSlot) {
  const used = new Set()
  const remapField = (obj, key) => {
    if (!obj || typeof obj !== 'object') return
    const v = obj[key]
    if (typeof v !== 'string' || v.length === 0) return
    const resolved = UUID_RE.test(v) ? v : resolveSlot(v)
    if (!resolved || !UUID_RE.test(resolved)) throw new Error(`Missing or invalid uploaded UUID for slot "${v}"`)
    const lower = resolved.toLowerCase()
    obj[key] = lower
    used.add(lower)
  }
  const remapCue = (cue) => {
    if (cue && typeof cue === 'object') remapField(cue, 'assetId')
  }
  const remapBlock = (block) => {
    if (!block || typeof block !== 'object' || !block.payload) return
    const p = block.payload
    switch (block.kind) {
      case 'vocab-grid':
      case 'vocab-strip':
      case 'glossary-box':
        for (const e of p.entries ?? []) {
          remapField(e, 'assetId')
          remapCue(e?.audioCue)
        }
        break
      case 'dialogue':
        remapCue(p.audioCue)
        for (const s of p.speakers ?? []) remapField(s, 'avatarAssetId')
        for (const l of p.lines ?? []) remapCue(l?.audioCue)
        break
      case 'reading-passage':
        remapCue(p.audioCue)
        for (const para of p.paragraphs ?? []) remapCue(para?.audioCue)
        break
      case 'grammar-box':
        for (const ex of p.examples ?? []) remapCue(ex?.audioCue)
        break
      case 'example-box':
        remapField(p, 'assetId')
        remapCue(p.audioCue)
        for (const l of p.lines ?? []) remapCue(l?.audioCue)
        break
      case 'speaking-drill':
        remapField(p, 'modelAssetId')
        remapCue(p.audioCue)
        for (const pair of p.cuePairs ?? []) remapField(pair, 'assetId')
        break
      case 'exercise-fill': {
        remapField(p, 'assetId')
        remapCue(p.audioCue)
        const groups = Array.isArray(p.groups) ? p.groups : null
        if (groups) {
          for (const g of groups) {
            remapField(g, 'assetId')
            for (const it of g.items ?? []) {
              remapField(it, 'assetId')
              remapCue(it?.audioCue)
            }
          }
        } else {
          for (const it of p.items ?? []) {
            remapField(it, 'assetId')
            remapCue(it?.audioCue)
          }
        }
        break
      }
      case 'exercise-choice': {
        remapField(p, 'assetId')
        remapCue(p.audioCue)
        const remapItems = (items) => {
          for (const it of items ?? []) {
            remapField(it, 'assetId')
            remapCue(it?.audioCue)
            for (const opt of it?.options ?? []) {
              remapField(opt, 'assetId')
              if (Array.isArray(opt?.assetIds)) {
                opt.assetIds = opt.assetIds.map((x) => {
                  if (typeof x !== 'string' || x.length === 0) return x
                  const resolved = UUID_RE.test(x) ? x : resolveSlot(x)
                  if (!resolved || !UUID_RE.test(resolved)) throw new Error(`Missing or invalid uploaded UUID for slot "${x}"`)
                  const lower = resolved.toLowerCase()
                  used.add(lower)
                  return lower
                })
              }
            }
          }
        }
        if (Array.isArray(p.groups)) {
          for (const g of p.groups) {
            remapField(g, 'assetId')
            remapItems(g.items)
          }
        } else remapItems(p.items)
        break
      }
      case 'exercise-match':
        remapField(p, 'assetId')
        remapCue(p.audioCue)
        for (const it of p.leftItems ?? []) remapField(it, 'assetId')
        for (const opt of p.rightOptions ?? []) remapField(opt, 'assetId')
        break
      case 'exercise-order':
        remapField(p, 'assetId')
        remapCue(p.audioCue)
        for (const it of p.items ?? []) {
          remapField(it, 'assetId')
          for (const tok of it?.tokens ?? []) remapField(tok, 'assetId')
        }
        break
      case 'exercise-write':
        remapField(p, 'assetId')
        remapCue(p.audioCue)
        for (const it of p.items ?? []) remapField(it, 'assetId')
        break
      case 'exercise-table':
        remapField(p, 'assetId')
        remapCue(p.audioCue)
        break
      case 'exercise-set':
        remapField(p, 'assetId')
        remapCue(p.audioCue)
        for (const part of p.parts ?? []) remapBlock({ kind: part.kind, payload: part.payload })
        break
      case 'artifact-card':
        remapField(p, 'avatarAssetId')
        break
      case 'illustration':
        remapField(p, 'assetId')
        break
      case 'illustration-gallery':
        for (const it of p.items ?? []) remapField(it, 'assetId')
        break
      case 'labeled-diagram':
        remapField(p, 'assetId')
        for (const spot of p.hotspots ?? []) remapCue(spot?.audioCue)
        break
      case 'cue-table':
        for (const row of p.rows ?? []) {
          for (const cell of row.cells ?? []) {
            if (cell && typeof cell === 'object') remapCue(cell.audioCue)
          }
        }
        break
      case 'hangeul-stroke-table':
        for (const row of p.rows ?? []) remapCue(row?.audioCue)
        break
      default:
        break
    }
  }

  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) remapBlock(block)
  }
  return [...used].sort()
}

// Collect expected rendered <img> media references per block from a chapter document (excludes audioCue.assetId).
export function collectExpectedImageRefs(doc) {
  const byBlock = new Map()
  let total = 0
  const record = (blockId, value) => {
    if (typeof value !== 'string' || value.length === 0) return
    total++
    const arr = byBlock.get(blockId) ?? []
    arr.push(value)
    byBlock.set(blockId, arr)
  }
  const visit = (ownerBlockId, kind, p) => {
    if (!p || typeof p !== 'object') return
    switch (kind) {
      case 'vocab-grid':
      case 'vocab-strip':
      case 'glossary-box':
        for (const e of p.entries ?? []) record(ownerBlockId, e?.assetId)
        break
      case 'dialogue':
        for (const s of p.speakers ?? []) record(ownerBlockId, s?.avatarAssetId)
        break
      case 'example-box':
        record(ownerBlockId, p.assetId)
        break
      case 'speaking-drill':
        record(ownerBlockId, p.modelAssetId)
        for (const pair of p.cuePairs ?? []) record(ownerBlockId, pair?.assetId)
        break
      case 'exercise-fill':
        record(ownerBlockId, p.assetId)
        if (Array.isArray(p.groups)) {
          for (const g of p.groups) {
            record(ownerBlockId, g?.assetId)
            for (const it of g?.items ?? []) record(ownerBlockId, it?.assetId)
          }
        } else {
          for (const it of p.items ?? []) record(ownerBlockId, it?.assetId)
        }
        break
      case 'exercise-choice': {
        record(ownerBlockId, p.assetId)
        const scanItems = (items) => {
          for (const it of items ?? []) {
            record(ownerBlockId, it?.assetId)
            for (const opt of it?.options ?? []) {
              record(ownerBlockId, opt?.assetId)
              if (Array.isArray(opt?.assetIds)) {
                for (const id of opt.assetIds) record(ownerBlockId, id)
              }
            }
          }
        }
        if (Array.isArray(p.groups)) {
          for (const g of p.groups) {
            record(ownerBlockId, g?.assetId)
            scanItems(g?.items)
          }
        } else scanItems(p.items)
        break
      }
      case 'exercise-match':
        record(ownerBlockId, p.assetId)
        for (const it of p.leftItems ?? []) record(ownerBlockId, it?.assetId)
        for (const opt of p.rightOptions ?? []) record(ownerBlockId, opt?.assetId)
        break
      case 'exercise-order':
        record(ownerBlockId, p.assetId)
        for (const it of p.items ?? []) {
          record(ownerBlockId, it?.assetId)
          for (const tok of it?.tokens ?? []) record(ownerBlockId, tok?.assetId)
        }
        break
      case 'exercise-write':
        record(ownerBlockId, p.assetId)
        for (const it of p.items ?? []) record(ownerBlockId, it?.assetId)
        break
      case 'exercise-table':
        record(ownerBlockId, p.assetId)
        break
      case 'exercise-set':
        record(ownerBlockId, p.assetId)
        for (const part of p.parts ?? []) visit(ownerBlockId, part.kind, part.payload)
        break
      case 'artifact-card':
        record(ownerBlockId, p.avatarAssetId)
        break
      case 'illustration':
        record(ownerBlockId, p.assetId)
        break
      case 'illustration-gallery':
        for (const it of p.items ?? []) record(ownerBlockId, it?.assetId)
        break
      case 'labeled-diagram':
        record(ownerBlockId, p.assetId)
        break
      default:
        break
    }
  }
  for (const page of doc.pages ?? []) {
    for (const block of page.blocks ?? []) visit(block.blockId, block.kind, block.payload)
  }
  return { total, byBlock }
}

async function main() {
  const files = process.argv.slice(2).filter((a) => !a.startsWith('-'))
  if (files.length === 0) {
    console.error('Usage: node tools/ebook-pipeline/strict-schema-guard.mjs <chapter.document.json> [...]')
    process.exit(2)
  }
  const schema = await loadKitSchema()
  let bad = 0
  for (const file of files) {
    const doc = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
    const res = validateStrictDocument(doc, schema)
    if (!res.ok) {
      bad++
      console.error(`FAIL ${file}`)
      for (const e of res.errors.slice(0, 20)) console.error(`  ${e}`)
    } else {
      console.log(`OK   ${file} (${res.data.pages.length} pages)`)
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
