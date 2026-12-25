import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const GMAIL_CLIP_LIMIT_BYTES = 100 * 1024
const FORBIDDEN_MOTIFS = /[\u{1F337}-\u{1F33B}\u{1F490}\u2728\u2B50\u{1F31F}]/u

export const EXPECTED_TEMPLATES = {
  confirmation: {
    requiredVars: ['ConfirmationURL', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
  },
  recovery: {
    requiredVars: ['ConfirmationURL', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
  },
  invite: {
    requiredVars: ['ConfirmationURL', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
  },
  email_change: {
    requiredVars: ['ConfirmationURL', 'Email', 'NewEmail', 'SiteURL'],
    requiredSubjectVars: [],
  },
  magic_link: {
    requiredVars: ['ConfirmationURL', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
  },
  reauthentication: {
    requiredVars: ['Token', 'Email', 'SiteURL'],
    requiredSubjectVars: ['Token'],
  },
}

export function parseAuthEmailTemplates(tomlText) {
  const result = {}
  let current = null
  for (const rawLine of tomlText.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '' || line.startsWith('#')) continue
    const section = /^\[([^\]]+)\]$/.exec(line)
    if (section !== null) {
      const match = /^auth\.email\.template\.([a-z0-9_]+)$/.exec(section[1].trim())
      current = match === null ? null : match[1]
      if (current !== null) result[current] ??= {}
      continue
    }
    if (current === null) continue
    const kv = /^([a-z0-9_]+)\s*=\s*"((?:[^"\\]|\\.)*)"/.exec(line)
    if (kv !== null) {
      result[current][kv[1]] = kv[2].replace(/\\"/g, '"')
    }
  }
  return result
}

export function validateTemplateHtml(name, html, spec = EXPECTED_TEMPLATES[name]) {
  const errors = []
  if (!/^<!DOCTYPE html>/i.test(html.trimStart())) {
    errors.push(`${name}: missing <!DOCTYPE html>`)
  }
  if (!/<html\b[^>]*\blang="vi"/i.test(html)) {
    errors.push(`${name}: missing <html lang="vi">`)
  }
  if (!/<title>[^<]+<\/title>/i.test(html)) {
    errors.push(`${name}: missing non-empty <title>`)
  }
  const bytes = Buffer.byteLength(html, 'utf8')
  if (bytes >= GMAIL_CLIP_LIMIT_BYTES) {
    errors.push(`${name}: template size ${bytes} bytes exceeds Gmail safe limit (${GMAIL_CLIP_LIMIT_BYTES})`)
  }
  if (/<script\b/i.test(html)) {
    errors.push(`${name}: must not contain <script>`)
  }
  if (/<svg\b/i.test(html)) {
    errors.push(`${name}: must not contain inline <svg> (stripped by Gmail/Outlook)`)
  }
  if (FORBIDDEN_MOTIFS.test(html)) {
    errors.push(`${name}: contains forbidden flower/star/sparkle emoji motif`)
  }
  if (!html.includes('Memo<span') || !html.includes('>X</span>')) {
    errors.push(`${name}: missing MemoX wordmark`)
  }
  const opens = (html.match(/\{\{/g) ?? []).length
  const closes = (html.match(/\}\}/g) ?? []).length
  if (opens !== closes) {
    errors.push(`${name}: unbalanced Go template braces ({{: ${opens}, }}: ${closes})`)
  }
  const ifCount = (html.match(/\{\{\s*(?:if|with|range)\b/g) ?? []).length
  const endCount = (html.match(/\{\{\s*end\s*\}\}/g) ?? []).length
  if (ifCount !== endCount) {
    errors.push(`${name}: unbalanced Go template blocks (if/with/range: ${ifCount}, end: ${endCount})`)
  }
  if (spec !== undefined) {
    for (const variable of spec.requiredVars) {
      const pattern = new RegExp(`\\{\\{[^}]*\\.${variable}\\b[^}]*\\}\\}`)
      if (!pattern.test(html)) {
        errors.push(`${name}: missing required Go template variable .${variable}`)
      }
    }
  }
  return errors
}

export function checkEmailTemplates(rootDir = ROOT) {
  const errors = []
  const configPath = resolve(rootDir, 'supabase/config.toml')
  if (!existsSync(configPath)) {
    return ['supabase/config.toml not found']
  }
  const templates = parseAuthEmailTemplates(readFileSync(configPath, 'utf8'))
  for (const [name, spec] of Object.entries(EXPECTED_TEMPLATES)) {
    const entry = templates[name]
    if (entry === undefined) {
      errors.push(`supabase/config.toml: missing [auth.email.template.${name}]`)
      continue
    }
    if (typeof entry.subject !== 'string' || entry.subject.trim() === '') {
      errors.push(`supabase/config.toml: [auth.email.template.${name}] missing subject`)
    } else {
      for (const variable of spec.requiredSubjectVars) {
        const pattern = new RegExp(`\\{\\{[^}]*\\.${variable}\\b[^}]*\\}\\}`)
        if (!pattern.test(entry.subject)) {
          errors.push(`supabase/config.toml: [auth.email.template.${name}] subject missing .${variable}`)
        }
      }
    }
    if (typeof entry.content_path !== 'string' || entry.content_path.trim() === '') {
      errors.push(`supabase/config.toml: [auth.email.template.${name}] missing content_path`)
      continue
    }
    const filePath = resolve(rootDir, entry.content_path)
    if (!existsSync(filePath)) {
      errors.push(`supabase/config.toml: [auth.email.template.${name}] file not found: ${entry.content_path}`)
      continue
    }
    const html = readFileSync(filePath, 'utf8')
    errors.push(...validateTemplateHtml(name, html, spec))
  }
  return errors
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const errors = checkEmailTemplates()
  if (errors.length > 0) {
    for (const error of errors) console.error(error)
    process.exit(1)
  }
  console.log(`All ${Object.keys(EXPECTED_TEMPLATES).length} Supabase email templates passed validation.`)
}
