#!/usr/bin/env node
/**
 * Upload approved 600x840 WebP covers to Cloudflare R2 (via the `media` Edge Function),
 * publish them, and attach them to Ebooks (`fc_ebooks_upsert_book`) or Stories
 * (`fc_stories_get_story_editor` + `fc_stories_save_story`) while preserving all other fields.
 *
 * Also supports `--list-live` to inspect live published ebooks & stories from Supabase.
 *
 * Examples:
 *   node tools/cover-studio/deploy_covers.mjs --list-live
 *   node tools/cover-studio/deploy_covers.mjs --config .verify-screen/generated-covers/covers.json --dir .verify-screen/generated-covers --dry-run
 *   node tools/cover-studio/deploy_covers.mjs --config .verify-screen/generated-covers/covers.json --dir .verify-screen/generated-covers --only story-live-loc-dinh-ky
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

export function parseEnvContent(text) {
  const out = {}
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#') || !line.includes('=')) continue
    const idx = line.indexOf('=')
    const key = line.slice(0, idx).trim()
    let val = line.slice(idx + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    out[key] = val
  }
  return out
}

export function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing env file: ${filePath}`)
  }
  return parseEnvContent(fs.readFileSync(filePath, 'utf8'))
}

export function parseCliArgs(argv) {
  const args = {
    config: null,
    dir: null,
    envFile: '.env.test.local',
    supabaseEnv: path.join('apps', 'web', '.env.local'),
    only: [],
    kind: 'all',
    dryRun: false,
    listLive: false,
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--dry-run') args.dryRun = true
    else if (a === '--list-live') args.listLive = true
    else if (a === '--config') args.config = argv[++i]
    else if (a === '--dir') args.dir = argv[++i]
    else if (a === '--env-file') args.envFile = argv[++i]
    else if (a === '--supabase-env') args.supabaseEnv = argv[++i]
    else if (a === '--kind') args.kind = argv[++i]
    else if (a === '--only') {
      args.only = String(argv[++i] ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    } else if (a === '--help' || a === '-h') {
      args.help = true
    } else {
      throw new Error(`Unknown flag: ${a}`)
    }
  }
  if (!['all', 'book', 'story'].includes(args.kind)) {
    throw new Error(`--kind must be one of all|book|story, got "${args.kind}"`)
  }
  return args
}

export function selectDeployTargets(rawConfig, { kind = 'all', only = [] } = {}) {
  const items = Array.isArray(rawConfig) ? rawConfig : rawConfig?.items
  if (!Array.isArray(items)) throw new Error('Config must contain an "items" array')
  const onlySet = new Set(only)
  const selected = []
  for (const item of items) {
    const itemKind = item.kind
    if (itemKind !== 'book' && itemKind !== 'story') {
      throw new Error(`${item.slug}: invalid kind "${itemKind}"`)
    }
    if (kind !== 'all' && itemKind !== kind) continue
    if (onlySet.size > 0 && !onlySet.has(item.slug)) continue
    if (itemKind === 'book' && !item.ebookSlug && !item.ebookId) continue
    if (itemKind === 'story' && !item.storyId) continue
    selected.push({
      slug: item.slug,
      kind: itemKind,
      file: item.file || `${item.slug}.webp`,
      ebookSlug: item.ebookSlug ?? null,
      ebookId: item.ebookId ?? null,
      storyId: item.storyId ?? null,
      title: item.title ?? item.slug,
    })
  }
  return selected
}

function createSupabaseAdminClient(pubEnv, credEnv) {
  const require = createRequire(path.join(REPO_ROOT, 'apps', 'web', 'package.json'))
  const { createClient } = require('@supabase/supabase-js')
  const email = credEnv.ADMIN_TEST_EMAIL || credEnv.TEST_USER_EMAIL
  const password = credEnv.ADMIN_TEST_PASSWORD || credEnv.TEST_USER_PASSWORD
  if (!email || !password) {
    throw new Error('Missing ADMIN_TEST_EMAIL/ADMIN_TEST_PASSWORD (or TEST_USER_EMAIL/TEST_USER_PASSWORD) in env file')
  }
  const sb = createClient(pubEnv.VITE_SUPABASE_URL, pubEnv.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return { sb, email, password }
}

async function callMedia(sb, body) {
  const { data, error } = await sb.functions.invoke('media', { body })
  if (error) {
    let detail = error.message
    if (error.context instanceof Response) detail = await error.context.text().catch(() => detail)
    throw new Error(`media(${body.action}) failed: ${detail}`)
  }
  return data
}

async function uploadAndPublishCover(sb, { filePath, uploadName, module, entityType, entityId }) {
  const bytes = fs.readFileSync(filePath)
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex')
  const grant = await callMedia(sb, {
    action: 'upload-url',
    mimeType: 'image/webp',
    size: bytes.byteLength,
    name: uploadName,
    module,
    entityType,
    entityId,
  })
  const put = await fetch(grant.upload.url, {
    method: 'PUT',
    headers: grant.upload.headers,
    body: bytes,
  })
  if (!put.ok) {
    const errText = await put.text().catch(() => '')
    throw new Error(`R2 PUT failed (${put.status}) for ${uploadName}: ${errText}`)
  }
  const done = await callMedia(sb, { action: 'complete-upload', uploadId: grant.uploadId })
  const assetId = String(done.assetId).toLowerCase()
  await callMedia(sb, { action: 'publish-batch', ids: [assetId] })
  return { assetId, sha256, bytes: bytes.byteLength }
}

async function listLiveCatalog(sb) {
  const { data: ebooks, error: bErr } = await sb
    .from('ebooks')
    .select('id, slug, title, level, status, cover_media_id')
    .is('deleted_at', null)
    .order('slug', { ascending: true })
  if (bErr) throw bErr

  const { data: stories, error: sErr } = await sb
    .from('stories')
    .select('id, title, status, cover_asset_id, level_tag_id')
    .is('deleted_at', null)
    .order('created_at', { ascending: true })
  if (sErr) throw sErr

  console.log(JSON.stringify({ ebooks, stories }, null, 2))
}

export async function main(argv = process.argv.slice(2)) {
  const args = parseCliArgs(argv)
  if (args.help) {
    console.log(
      'Usage: node tools/cover-studio/deploy_covers.mjs [--list-live] | --config <covers.json> --dir <out-dir> [--env-file .env.test.local] [--supabase-env apps/web/.env.local] [--kind all|book|story] [--only slug1,slug2] [--dry-run]',
    )
    return 0
  }

  const pubEnv = loadEnvFile(path.resolve(REPO_ROOT, args.supabaseEnv))
  const credEnv = loadEnvFile(path.resolve(REPO_ROOT, args.envFile))
  const { sb, email, password } = createSupabaseAdminClient(pubEnv, credEnv)
  const { data: authData, error: authErr } = await sb.auth.signInWithPassword({ email, password })
  if (authErr || !authData.user) throw new Error(`Auth failed: ${authErr?.message ?? 'no user'}`)

  if (args.listLive) {
    await listLiveCatalog(sb)
    return 0
  }

  if (!args.config) throw new Error('Missing --config <path/to/covers.json>')
  const configPath = path.resolve(args.config)
  const coversDir = path.resolve(args.dir || path.dirname(configPath))
  const rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  const targets = selectDeployTargets(rawConfig, { kind: args.kind, only: args.only })
  if (targets.length === 0) throw new Error('No deployable targets matched (ensure ebookSlug/ebookId or storyId is set)')

  console.log(`Authenticated as ${authData.user.email} (role=${authData.user.app_metadata?.role})`)
  const log = { deployedAt: new Date().toISOString(), dryRun: args.dryRun, ebooks: [], stories: [] }

  for (const item of targets) {
    const filePath = path.join(coversDir, item.file)
    if (!fs.existsSync(filePath)) throw new Error(`Missing WebP cover file: ${filePath}`)

    if (item.kind === 'book') {
      let query = sb
        .from('ebooks')
        .select('id, series_id, slug, title, level, template_key, fidelity_tier, source_language_id, cover_media_id, access_mode, status')
        .is('deleted_at', null)
      query = item.ebookId ? query.eq('id', item.ebookId) : query.eq('slug', item.ebookSlug)
      const { data: book, error: bErr } = await query.single()
      if (bErr || !book) throw new Error(`Ebook lookup failed for ${item.ebookSlug ?? item.ebookId}: ${bErr?.message}`)

      if (args.dryRun) {
        console.log(`[DRY-RUN EBOOK] ${book.slug} (${book.title}) <- ${item.file} (current=${book.cover_media_id})`)
        log.ebooks.push({ slug: book.slug, id: book.id, title: book.title, file: item.file, previousAssetId: book.cover_media_id })
        continue
      }

      const uploaded = await uploadAndPublishCover(sb, {
        filePath,
        uploadName: `${book.slug}-cover.webp`,
        module: 'ebooks',
        entityType: 'ebook',
        entityId: book.id,
      })
      const { error: uErr } = await sb.rpc('fc_ebooks_upsert_book', {
        p_id: book.id,
        p_series_id: book.series_id,
        p_slug: book.slug,
        p_title: book.title,
        p_level: book.level,
        p_template_key: book.template_key,
        p_fidelity_tier: book.fidelity_tier,
        p_source_language_id: book.source_language_id,
        p_cover_media_id: uploaded.assetId,
        p_access_mode: book.access_mode,
        p_status: book.status,
      })
      if (uErr) throw new Error(`fc_ebooks_upsert_book failed for ${book.slug}: ${uErr.message}`)
      log.ebooks.push({
        slug: book.slug,
        id: book.id,
        title: book.title,
        file: item.file,
        previousAssetId: book.cover_media_id,
        newAssetId: uploaded.assetId,
        bytes: uploaded.bytes,
        sha256: uploaded.sha256,
      })
      console.log(`[EBOOK OK] ${book.slug} (${book.title}) -> ${uploaded.assetId}`)
    } else {
      const { data: editorData, error: sErr } = await sb.rpc('fc_stories_get_story_editor', { p_id: item.storyId })
      if (sErr || !editorData?.story) throw new Error(`Story lookup failed for ${item.storyId}: ${sErr?.message}`)
      const st = editorData.story

      if (args.dryRun) {
        console.log(`[DRY-RUN STORY] ${st.title} (${st.id}) <- ${item.file} (current=${st.cover_asset_id})`)
        log.stories.push({ slug: item.slug, id: st.id, title: st.title, file: item.file, previousAssetId: st.cover_asset_id })
        continue
      }

      const uploaded = await uploadAndPublishCover(sb, {
        filePath,
        uploadName: `${item.slug}-cover.webp`,
        module: 'stories',
        entityType: 'story',
        entityId: st.id,
      })
      const { error: saveErr } = await sb.rpc('fc_stories_save_story', {
        p_id: st.id,
        p_title: st.title,
        p_description: st.description ?? '',
        p_cover_asset_id: uploaded.assetId,
        p_text_language_id: st.text_language_id,
        p_translation_language_ids: (st.translation_language_ids ?? []).map(Number),
        p_level_tag_id: st.level_tag_id,
        p_is_learnable: Boolean(st.is_learnable),
        p_is_completed: Boolean(st.is_completed),
        p_tag_ids: st.tag_ids ?? [],
      })
      if (saveErr) throw new Error(`fc_stories_save_story failed for ${st.title}: ${saveErr.message}`)
      log.stories.push({
        slug: item.slug,
        id: st.id,
        title: st.title,
        file: item.file,
        previousAssetId: st.cover_asset_id,
        newAssetId: uploaded.assetId,
        bytes: uploaded.bytes,
        sha256: uploaded.sha256,
      })
      console.log(`[STORY OK] ${st.title} (${st.id}) -> ${uploaded.assetId}`)
    }
  }

  if (!args.dryRun) {
    const logPath = path.join(coversDir, 'deploy-log.json')
    fs.writeFileSync(logPath, JSON.stringify(log, null, 2) + '\n', 'utf8')
    console.log(`\nDONE: ${log.ebooks.length} ebooks + ${log.stories.length} stories deployed. Log saved to ${logPath}`)
  }
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((err) => {
    console.error(err)
    process.exit(1)
  })
}
