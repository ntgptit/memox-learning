import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const GMAIL_CLIP_LIMIT_BYTES = 100 * 1024
const FORBIDDEN_MOTIFS = /[\u{1F337}-\u{1F33B}\u{1F490}\u2728\u2B50\u{1F31F}]/u

export const EXPECTED_TEMPLATES = {
  confirmation: {
    requiredVars: ['ConfirmationURL', 'Token', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"'],
  },
  recovery: {
    requiredVars: ['ConfirmationURL', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"'],
  },
  invite: {
    requiredVars: ['ConfirmationURL', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"', '.Data.class_name', '.Data.teacher_name'],
  },
  email_change: {
    requiredVars: ['ConfirmationURL', 'Email', 'NewEmail', 'SiteURL'],
    requiredSubjectVars: [],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"'],
  },
  magic_link: {
    requiredVars: ['ConfirmationURL', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"'],
  },
  reauthentication: {
    requiredVars: ['Token', 'Email', 'SiteURL'],
    requiredSubjectVars: ['Token'],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"'],
  },
}

export const EXPECTED_NOTIFICATIONS = {
  password_changed: {
    requiredVars: ['Email', 'SiteURL'],
    requiredSubjectVars: [],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"'],
  },
  email_changed: {
    requiredVars: ['OldEmail', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"'],
  },
  identity_linked: {
    requiredVars: ['Provider', 'Email', 'SiteURL'],
    requiredSubjectVars: [],
    requiredSnippets: ['eq $lang "ko"', 'eq $lang "en"'],
  },
}

export function parseAuthEmailConfig(tomlText) {
  const templates = {}
  const notifications = {}
  let target = null
  for (const rawLine of tomlText.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (line === '' || line.startsWith('#')) continue
    const section = /^\[([^\]]+)\]$/.exec(line)
    if (section !== null) {
      const name = section[1].trim()
      const templateMatch = /^auth\.email\.template\.([a-z0-9_]+)$/.exec(name)
      const notificationMatch = /^auth\.email\.notification\.([a-z0-9_]+)$/.exec(name)
      if (templateMatch !== null) {
        templates[templateMatch[1]] ??= {}
        target = templates[templateMatch[1]]
      } else if (notificationMatch !== null) {
        notifications[notificationMatch[1]] ??= {}
        target = notifications[notificationMatch[1]]
      } else {
        target = null
      }
      continue
    }
    if (target === null) continue
    const stringKv = /^([a-z0-9_]+)\s*=\s*"((?:[^"\\]|\\.)*)"/.exec(line)
    if (stringKv !== null) {
      target[stringKv[1]] = stringKv[2].replace(/\\"/g, '"')
      continue
    }
    const boolKv = /^([a-z0-9_]+)\s*=\s*(true|false)\b/.exec(line)
    if (boolKv !== null) {
      target[boolKv[1]] = boolKv[2] === 'true'
    }
  }
  return { templates, notifications }
}

export function parseAuthEmailTemplates(tomlText) {
  return parseAuthEmailConfig(tomlText).templates
}

export function validateTemplateHtml(name, html, spec = EXPECTED_TEMPLATES[name] ?? EXPECTED_NOTIFICATIONS[name]) {
  const errors = []
  const withoutLeadingGo = html.replace(/^(?:\s*\{\{[\s\S]*?\}\}\s*)+/, '')
  if (!/^<!DOCTYPE html>/i.test(withoutLeadingGo.trimStart())) {
    errors.push(`${name}: missing <!DOCTYPE html>`)
  }
  if (!/<html\b[^>]*\blang="/i.test(html)) {
    errors.push(`${name}: missing <html lang="...">`)
  }
  if (!/<title>[\s\S]+?<\/title>/i.test(html)) {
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
  const blockOpens = (html.match(/\{\{-?\s*(?:if|with|range)\b/g) ?? []).length
  const blockEnds = (html.match(/\{\{-?\s*end\s*-?\}\}/g) ?? []).length
  if (blockOpens !== blockEnds) {
    errors.push(`${name}: unbalanced Go template blocks (if/with/range: ${blockOpens}, end: ${blockEnds})`)
  }
  if (spec !== undefined) {
    for (const variable of spec.requiredVars ?? []) {
      const pattern = new RegExp(`\\{\\{[^}]*\\.${variable}\\b[^}]*\\}\\}`)
      if (!pattern.test(html)) {
        errors.push(`${name}: missing required Go template variable .${variable}`)
      }
    }
    for (const snippet of spec.requiredSnippets ?? []) {
      if (!html.includes(snippet)) {
        errors.push(`${name}: missing required template snippet "${snippet}"`)
      }
    }
  }
  return errors
}

function validateSection(errors, rootDir, sectionKind, parsed, expected) {
  for (const [name, spec] of Object.entries(expected)) {
    const entry = parsed[name]
    const label = `[auth.email.${sectionKind}.${name}]`
    if (entry === undefined) {
      errors.push(`supabase/config.toml: missing ${label}`)
      continue
    }
    if (sectionKind === 'notification' && entry.enabled !== true) {
      errors.push(`supabase/config.toml: ${label} must set enabled = true`)
    }
    if (typeof entry.subject !== 'string' || entry.subject.trim() === '') {
      errors.push(`supabase/config.toml: ${label} missing subject`)
    } else {
      for (const variable of spec.requiredSubjectVars ?? []) {
        const pattern = new RegExp(`\\{\\{[^}]*\\.${variable}\\b[^}]*\\}\\}`)
        if (!pattern.test(entry.subject)) {
          errors.push(`supabase/config.toml: ${label} subject missing .${variable}`)
        }
      }
    }
    if (typeof entry.content_path !== 'string' || entry.content_path.trim() === '') {
      errors.push(`supabase/config.toml: ${label} missing content_path`)
      continue
    }
    const filePath = resolve(rootDir, entry.content_path)
    if (!existsSync(filePath)) {
      errors.push(`supabase/config.toml: ${label} file not found: ${entry.content_path}`)
      continue
    }
    const html = readFileSync(filePath, 'utf8')
    errors.push(...validateTemplateHtml(name, html, spec))
  }
}

export function checkEmailTemplates(rootDir = ROOT) {
  const errors = []
  const configPath = resolve(rootDir, 'supabase/config.toml')
  if (!existsSync(configPath)) {
    return ['supabase/config.toml not found']
  }
  const { templates, notifications } = parseAuthEmailConfig(readFileSync(configPath, 'utf8'))
  validateSection(errors, rootDir, 'template', templates, EXPECTED_TEMPLATES)
  validateSection(errors, rootDir, 'notification', notifications, EXPECTED_NOTIFICATIONS)
  return errors
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const errors = checkEmailTemplates()
  if (errors.length > 0) {
    for (const error of errors) console.error(error)
    process.exit(1)
  }
  const total = Object.keys(EXPECTED_TEMPLATES).length + Object.keys(EXPECTED_NOTIFICATIONS).length
  console.log(`All ${total} Supabase email templates (6 auth + 3 security notifications) passed validation.`)
}
