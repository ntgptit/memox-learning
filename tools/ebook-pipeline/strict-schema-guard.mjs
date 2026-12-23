// Strict schema + migrator + custom-block validator & schema-aware media remapper (Gate 5A / deploy preflight).
// Field coverage matches packages/ebook-templates/src/core/schema/document.ts:extractMediaAssetIds 1-to-1.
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
  const kgiuAppPath = path.join(pkg, 'series', 'korean-grammar-in-use', 'supported-appearances.ts')
  const kgiuAppearances = fs.existsSync(kgiuAppPath) ? await import(pathToFileURL(kgiuAppPath).href) : {}
  return { ...schema, ...registry, ...kgiuAppearances }
}

const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k)

// Zod strips unknown keys without an issue, so a document written for a newer schema parses "clean" while its
// layout fields vanish. Lists every key (or array member) of `input` absent from `parsed`; keys the schema adds
// (defaults) are not reported, and neither are the descendants of a key already lost.
export function collectLostKeys(input, parsed, path = '') {
  if (Array.isArray(input)) {
    return input.flatMap((value, i) =>
      Array.isArray(parsed) && i < parsed.length
        ? collectLostKeys(value, parsed[i], `${path}[${i}]`)
        : [{ path: `${path}[${i}]` }],
    )
  }
  if (!input || typeof input !== 'object') return []
  return Object.keys(input).flatMap((key) => {
    if (input[key] === undefined) return []
    const next = path ? `${path}.${key}` : key
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !hasOwn(parsed, key)) return [{ path: next }]
    return collectLostKeys(input[key], parsed[key], next)
  })
}

// One line per block kind + key, with the count and the first place it happened.
function lostKeyErrors(doc, data, customData) {
  const groups = new Map()
  const add = (scope, key, where) => {
    const id = `${scope} ${key.replace(/\[\d+\]/g, '[]')}`
    const g = groups.get(id) ?? { id, count: 0, first: where }
    g.count += 1
    groups.set(id, g)
  }
  for (const { path: lost } of collectLostKeys(doc, data)) {
    const m = /^pages\[(\d+)\]\.blocks\[(\d+)\]\.(.+)$/.exec(lost)
    const block = m ? doc.pages[Number(m[1])].blocks[Number(m[2])] : null
    if (block) add(block.kind, m[3], `block ${block.blockId}, ${lost}`)
    else add('document', lost, lost)
  }
  for (const { block, parsed } of customData) {
    for (const { path: lost } of collectLostKeys(block.payload.data, parsed)) {
      add(`custom(${block.payload.customTypeId})`, `payload.data.${lost}`, `block ${block.blockId}, payload.data.${lost}`)
    }
  }
  return [...groups.values()].map((g) => `LOST_KEY(${g.id}) ×${g.count}: schema strips it, first at ${g.first}`)
}

// Validate a chapter document strictly: Zod schema (nothing stripped), pure migrator (zero replacedBlocks),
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

  const customData = []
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
      } else {
        customData.push({ block, parsed: check.data })
      }
    }
  }
  errors.push(...lostKeyErrors(doc, parsed.data, customData))
  if (parsed.data.templateKey.startsWith('korean-grammar-in-use/') && schema.KGIU_SUPPORTED_APPEARANCES_BY_KIND) {
    for (const page of parsed.data.pages) {
      for (const block of page.blocks) {
        if (block.appearance === undefined) continue
        const allowed = schema.KGIU_SUPPORTED_APPEARANCES_BY_KIND[block.kind]
        if (!Array.isArray(allowed) || !allowed.includes(block.appearance)) {
          errors.push(`UNSUPPORTED_KGIU_APPEARANCE(${block.blockId}): kind="${block.kind}" does not support appearance="${block.appearance}"`)
        }
      }
    }
  }
  return { ok: errors.length === 0, data: parsed.data, errors }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Shared exact non-custom media traversal matching core/schema/document.ts:extractMediaAssetIds 1-to-1.
// Calls visitImage(ownerBlockId, obj, key) for image-bearing fields, visitImageArray(ownerBlockId, obj, key) for assetIds,
// and visitCue(ownerBlockId, cue) for audioCue objects.
function walkDocumentMedia(doc, { onImageField, onImageArrayField, onCue }) {
  const visitBlock = (ownerBlockId, kind, p) => {
    if (!p || typeof p !== 'object') return
    switch (kind) {
      case 'vocab-grid':
      case 'vocab-strip':
      case 'glossary-box':
        for (const e of p.entries ?? []) {
          onImageField(ownerBlockId, e, 'assetId')
          onCue(ownerBlockId, e?.audioCue)
        }
        break
      case 'dialogue':
        onCue(ownerBlockId, p.audioCue)
        for (const s of p.speakers ?? []) onImageField(ownerBlockId, s, 'avatarAssetId')
        for (const l of p.lines ?? []) {
          onImageField(ownerBlockId, l, 'assetId')
          onCue(ownerBlockId, l?.audioCue)
        }
        break
      case 'reading-passage':
        onCue(ownerBlockId, p.audioCue)
        for (const para of p.paragraphs ?? []) {
          onImageField(ownerBlockId, para, 'avatarAssetId')
          onCue(ownerBlockId, para?.audioCue)
        }
        break
      case 'grammar-box':
        for (const ex of p.examples ?? []) onCue(ownerBlockId, ex?.audioCue)
        break
      case 'example-box':
        for (const l of p.lines ?? []) {
          onImageField(ownerBlockId, l, 'assetId')
          onCue(ownerBlockId, l?.audioCue)
        }
        break
      case 'speaking-drill':
        onCue(ownerBlockId, p.audioCue)
        onImageField(ownerBlockId, p, 'modelAssetId')
        for (const l of p.modelLines ?? []) onCue(ownerBlockId, l?.audioCue)
        for (const pair of p.cuePairs ?? []) onImageField(ownerBlockId, pair, 'assetId')
        break
      case 'exercise-fill':
        onCue(ownerBlockId, p.audioCue)
        if (Array.isArray(p.groups)) {
          for (const g of p.groups) {
            onImageField(ownerBlockId, g, 'assetId')
            for (const it of g.items ?? []) {
              onImageField(ownerBlockId, it, 'assetId')
              onCue(ownerBlockId, it?.audioCue)
            }
          }
        } else {
          for (const it of p.items ?? []) {
            onImageField(ownerBlockId, it, 'assetId')
            onCue(ownerBlockId, it?.audioCue)
          }
        }
        break
      case 'exercise-choice': {
        onCue(ownerBlockId, p.audioCue)
        const visitItems = (items) => {
          for (const it of items ?? []) {
            onImageField(ownerBlockId, it, 'assetId')
            onCue(ownerBlockId, it?.audioCue)
            for (const opt of it?.options ?? []) {
              onImageField(ownerBlockId, opt, 'assetId')
              onImageArrayField(ownerBlockId, opt, 'assetIds')
            }
          }
        }
        if (Array.isArray(p.groups)) {
          for (const g of p.groups) {
            onImageField(ownerBlockId, g, 'assetId')
            visitItems(g.items)
          }
        } else visitItems(p.items)
        break
      }
      case 'exercise-match':
        onCue(ownerBlockId, p.audioCue)
        for (const it of p.leftItems ?? []) {
          onImageField(ownerBlockId, it, 'assetId')
          onCue(ownerBlockId, it?.audioCue)
        }
        for (const opt of p.rightOptions ?? []) onImageField(ownerBlockId, opt, 'assetId')
        break
      case 'exercise-order':
        onCue(ownerBlockId, p.audioCue)
        for (const it of p.items ?? []) {
          onImageField(ownerBlockId, it, 'assetId')
          onCue(ownerBlockId, it?.audioCue)
          for (const tok of it?.tokens ?? []) onImageField(ownerBlockId, tok, 'assetId')
        }
        break
      case 'exercise-write':
        onCue(ownerBlockId, p.audioCue)
        for (const it of p.items ?? []) {
          onImageField(ownerBlockId, it, 'assetId')
          onCue(ownerBlockId, it?.audioCue)
        }
        break
      case 'exercise-table':
        onCue(ownerBlockId, p.audioCue)
        break
      case 'exercise-set':
        onCue(ownerBlockId, p.audioCue)
        onImageField(ownerBlockId, p, 'assetId')
        for (const part of p.parts ?? []) visitBlock(ownerBlockId, part.kind, part.payload)
        break
      case 'artifact-card':
        onImageField(ownerBlockId, p, 'avatarAssetId')
        break
      case 'illustration':
        onImageField(ownerBlockId, p, 'assetId')
        break
      case 'illustration-gallery':
        for (const it of p.items ?? []) onImageField(ownerBlockId, it, 'assetId')
        break
      case 'labeled-diagram':
        onImageField(ownerBlockId, p, 'assetId')
        for (const spot of p.hotspots ?? []) onCue(ownerBlockId, spot?.audioCue)
        break
      case 'cue-table':
        onCue(ownerBlockId, p.audioCue)
        for (const cell of p.headerCells ?? []) {
          if (cell && typeof cell === 'object') {
            onImageField(ownerBlockId, cell, 'assetId')
            onCue(ownerBlockId, cell.audioCue)
            for (const l of cell.lines ?? []) onImageField(ownerBlockId, l, 'assetId')
          }
        }
        for (const row of p.rows ?? []) {
          for (const cell of row.cells ?? []) {
            if (cell && typeof cell === 'object') {
              onImageField(ownerBlockId, cell, 'assetId')
              onCue(ownerBlockId, cell.audioCue)
              for (const l of cell.lines ?? []) onImageField(ownerBlockId, l, 'assetId')
            }
          }
        }
        break
      case 'hangeul-stroke-table':
        for (const row of p.rows ?? []) onCue(ownerBlockId, row?.audioCue)
        break
      case 'section-heading':
        onCue(ownerBlockId, p.audioCue)
        break
      default:
        break
    }
  }
  for (const page of doc?.pages ?? []) {
    for (const block of page?.blocks ?? []) {
      visitBlock(block.blockId, block.kind, block.payload)
    }
  }
}

// Schema-aware media remapper: rewrites ONLY the exact non-custom media fields that
// extractMediaAssetIds() and the SQL publish guard recognize (never opaque custom.payload.data).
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
  walkDocumentMedia(doc, {
    onImageField: (_bid, obj, key) => remapField(obj, key),
    onImageArrayField: (_bid, obj, key) => {
      if (!obj || !Array.isArray(obj[key])) return
      obj[key] = obj[key].map((x) => {
        if (typeof x !== 'string' || x.length === 0) return x
        const resolved = UUID_RE.test(x) ? x : resolveSlot(x)
        if (!resolved || !UUID_RE.test(resolved)) throw new Error(`Missing or invalid uploaded UUID for slot "${x}"`)
        const lower = resolved.toLowerCase()
        used.add(lower)
        return lower
      })
    },
    onCue: (_bid, cue) => {
      if (cue && typeof cue === 'object') remapField(cue, 'assetId')
    },
  })
  return [...used].sort()
}

// Collect expected rendered <img> media references per block (excludes audioCue.assetId).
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
  walkDocumentMedia(doc, {
    onImageField: (bid, obj, key) => record(bid, obj?.[key]),
    onImageArrayField: (bid, obj, key) => {
      if (!obj || !Array.isArray(obj[key])) return
      for (const id of obj[key]) record(bid, id)
    },
    onCue: () => {},
  })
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
