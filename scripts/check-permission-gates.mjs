#!/usr/bin/env node
// Lists the routine gates of supabase/schemas that still decide by role name instead of by permission (P5,
// docs/plans/2026-12-12-admin-permissions-design.md section 7.3): a call of an old role check or assert or of fc_accounts_list_my_roles,
// the role in the JWT (app_metadata), or a raw read of the role of the signed-in account (auth.uid()) or of the explicit actor (p_actor),
// also through a variable assigned from them and across the lines of one statement. Only the routine body (between $$) is read.
// The role of a target account is data, not a gate, and is not listed.
// Routines kept on roles on purpose are in KEEP_ROLE with the reason.
//   node scripts/check-permission-gates.mjs            exit 1 when a gate is left (run by scripts/test-db.sh since P5 5a-2)
//   node scripts/check-permission-gates.mjs --report   print every gate still on roles, exit 0
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const DEFAULT_ROOT = fileURLToPath(new URL('../supabase/schemas', import.meta.url))

const OLD_CHECK = /\b(fc_accounts_(?:check_(?:admin|super_admin|content_editor|teacher|role)|assert_(?:admin_role|content_editor)|list_my_roles))\s*\(/
const JWT_ROLE = /\bapp_metadata\b/
const ROLE_LITERAL = /'(?:admin|super_admin|editor|teacher)'/
const ACTOR_SOURCE = /\b([a-z_][a-z0-9_]*)\s+(?:uuid\s*)?(?::=|default)\s*\(?\s*(?:select\s+)?(?:auth\.uid\(\)|p_actor\b)/gi

const OLD_CHECK_KEPT = 'old role check, kept with its body for v1 (design section 9)'
export const KEEP_ROLE = new Map([
  ['fc_accounts_check_admin', OLD_CHECK_KEPT],
  ['fc_accounts_check_super_admin', OLD_CHECK_KEPT],
  ['fc_accounts_check_content_editor', OLD_CHECK_KEPT],
  ['fc_accounts_check_teacher', OLD_CHECK_KEPT],
  ['fc_accounts_check_role', OLD_CHECK_KEPT],
  ['fc_accounts_assert_admin_role', OLD_CHECK_KEPT],
  ['fc_accounts_assert_content_editor', OLD_CHECK_KEPT],
  ['fc_accounts_guard_super_admin_implies_admin_trigger', 'invariant on user_roles: super_admin always comes with admin'],
  ['fc_accounts_grant_super_admin', 'the only way to make a super admin, run from a migration'],
  ['fc_accounts_list_my_roles', 'lists the roles of the signed-in account, not a gate'],
])

function sqlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return sqlFiles(path)
    return entry.name.endsWith('.sql') ? [path] : []
  })
}

function lineGate(text) {
  const call = OLD_CHECK.exec(text)
  if (call !== null) return `calls ${call[1]}`
  if (JWT_ROLE.test(text)) return 'reads the role in the JWT (app_metadata)'
  return null
}

function bodyRange(lines) {
  const open = lines.findIndex((line) => line.includes('$$'))
  if (open === -1) return [0, lines.length]
  const close = lines.findIndex((line, index) => index > open && line.includes('$$'))
  return [open, close === -1 ? lines.length : close + 1]
}

function actorPattern(body) {
  const names = ['auth\\.uid\\(\\)', 'p_actor']
  for (const match of body.matchAll(ACTOR_SOURCE)) names.push(match[1])
  return new RegExp(`(?:${names.map((name) => (name.includes('\\') ? name : `\\b${name}\\b`)).join('|')})`)
}

function routineGates(lines) {
  const [from, to] = bodyRange(lines)
  const found = new Map()
  for (let index = from; index < to; index += 1) {
    const why = lineGate(lines[index])
    if (why !== null) found.set(index, why)
  }
  const actor = actorPattern(lines.slice(from, to).join('\n'))
  let statement = []
  for (let index = from; index < to; index += 1) {
    statement.push(index)
    if (!lines[index].includes(';') && index < to - 1) continue
    const text = statement.map((at) => lines[at]).join('\n')
    if (text.includes('role_code') && ROLE_LITERAL.test(text) && actor.test(text.replace(ACTOR_SOURCE, ''))) {
      const at = statement.find((line) => ROLE_LITERAL.test(lines[line])) ?? statement[0]
      if (!found.has(at)) found.set(at, 'reads the role of the signed-in account or the actor')
    }
    statement = []
  }
  return [...found].sort((a, b) => a[0] - b[0])
}

export function findRoleGates(root = DEFAULT_ROOT) {
  const gates = []
  for (const path of sqlFiles(root).sort()) {
    const routine = path.slice(path.lastIndexOf(sep) + 1, -'.sql'.length)
    if (KEEP_ROLE.has(routine)) continue
    const file = relative(root, path).split(sep).join('/')
    const lines = readFileSync(path, 'utf8').split('\n')
    for (const [index, why] of routineGates(lines)) gates.push({ file, line: index + 1, why, text: lines[index].trim() })
  }
  return gates
}

export function main(args, root = DEFAULT_ROOT) {
  const strict = !args.includes('--report')
  const gates = findRoleGates(root)
  for (const gate of gates) console.log(`${gate.file}:${gate.line} ${gate.why}: ${gate.text}`)
  const routines = new Set(gates.map((gate) => gate.file)).size
  console.log(`${gates.length} routine gate(s) still on roles in ${routines} routine(s); ${KEEP_ROLE.size} routine(s) kept on roles on purpose.`)
  if (strict && gates.length > 0) {
    console.error('check-permission-gates: a gate still decides by role name; ask for a permission (fc_accounts_assert_permission) or add the routine to KEEP_ROLE with the reason.')
    return 1
  }
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2))
