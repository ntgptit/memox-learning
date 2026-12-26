import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { checkEmailTemplates, EXPECTED_NOTIFICATIONS, EXPECTED_TEMPLATES, parseAuthEmailConfig } from './check-email-templates.mjs'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const API_BASE = 'https://api.supabase.com/v1/projects'

export function buildAuthEmailPayload(rootDir = ROOT) {
  const errors = checkEmailTemplates(rootDir)
  if (errors.length > 0) {
    throw new Error(`Email templates failed validation:\n${errors.join('\n')}`)
  }
  const toml = readFileSync(resolve(rootDir, 'supabase/config.toml'), 'utf8')
  const { templates, notifications } = parseAuthEmailConfig(toml)
  const payload = {}

  for (const name of Object.keys(EXPECTED_TEMPLATES)) {
    const entry = templates[name]
    payload[`mailer_subjects_${name}`] = entry.subject
    payload[`mailer_templates_${name}_content`] = readFileSync(resolve(rootDir, entry.content_path), 'utf8')
  }

  for (const name of Object.keys(EXPECTED_NOTIFICATIONS)) {
    const entry = notifications[name]
    payload[`mailer_notifications_${name}_enabled`] = Boolean(entry.enabled)
    payload[`mailer_subjects_${name}_notification`] = entry.subject
    payload[`mailer_templates_${name}_notification_content`] = readFileSync(resolve(rootDir, entry.content_path), 'utf8')
  }

  return payload
}

export async function syncSupabaseEmailTemplates({ projectRef, accessToken, rootDir = ROOT, dryRun = false, fetchImpl = fetch }) {
  const payload = buildAuthEmailPayload(rootDir)
  const keys = Object.keys(payload).sort()
  const totalBytes = Buffer.byteLength(JSON.stringify(payload), 'utf8')

  if (dryRun) {
    return { dryRun: true, projectRef: projectRef ?? null, keys, totalBytes }
  }
  if (typeof projectRef !== 'string' || !/^[a-z0-9]{20}$/i.test(projectRef.trim())) {
    throw new Error('Missing or invalid --project-ref (expected a 20-character Supabase project ref).')
  }
  if (typeof accessToken !== 'string' || accessToken.trim() === '') {
    throw new Error('Missing SUPABASE_ACCESS_TOKEN environment variable.')
  }

  const url = `${API_BASE}/${projectRef.trim()}/config/auth`
  const response = await fetchImpl(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${accessToken.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    const detail = await response.text().catch(() => '')
    throw new Error(`Supabase Management API PATCH ${url} failed (${response.status}): ${detail.slice(0, 300)}`)
  }

  return { dryRun: false, projectRef: projectRef.trim(), keys, totalBytes }
}

export function parseCliArgs(argv) {
  let dryRun = false
  let projectRef = process.env.SUPABASE_PROJECT_REF ?? ''
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--dry-run') {
      dryRun = true
    } else if (arg === '--project-ref' && argv[i + 1] !== undefined) {
      projectRef = argv[i + 1]
      i += 1
    } else {
      throw new Error(`Unknown argument: ${arg}`)
    }
  }
  return { dryRun, projectRef }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const { dryRun, projectRef } = parseCliArgs(process.argv.slice(2))
    const result = await syncSupabaseEmailTemplates({
      projectRef,
      accessToken: process.env.SUPABASE_ACCESS_TOKEN ?? '',
      dryRun,
    })
    console.log(
      dryRun
        ? `Dry run OK: ${result.keys.length} auth config fields ready (${result.totalBytes} bytes).`
        : `Synced ${result.keys.length} auth email config fields to project ${result.projectRef} (${result.totalBytes} bytes).`,
    )
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exit(1)
  }
}
