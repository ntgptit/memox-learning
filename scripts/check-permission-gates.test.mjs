import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

import { KEEP_ROLE, findRoleGates } from './check-permission-gates.mjs'

const SCRIPT = new URL('./check-permission-gates.mjs', import.meta.url)

function schemas(files) {
  const root = mkdtempSync(join(tmpdir(), 'permission-gates-'))
  for (const [path, body] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(join(full, '..'), { recursive: true })
    writeFileSync(full, body)
  }
  return root
}

const routine = (name, body) => `CREATE OR REPLACE FUNCTION public.${name}() RETURNS void\n    LANGUAGE plpgsql\n    AS $$\nbegin\n${body}\nend;\n$$;\n`

test('finds a call of an old role check and names the file and the line', () => {
  const root = schemas({ 'public/functions/admin/fc_admin_probe.sql': routine('fc_admin_probe', "  if not (select public.fc_accounts_check_admin()) then\n    raise exception 'no';\n  end if;") })
  assert.deepEqual(findRoleGates(root), [
    { file: 'public/functions/admin/fc_admin_probe.sql', line: 5, why: 'calls fc_accounts_check_admin', text: 'if not (select public.fc_accounts_check_admin()) then' },
  ])
})

test('finds every old check and assert, and a raw read of the role of the signed-in account or the actor', () => {
  const body = [
    '  perform public.fc_accounts_assert_admin_role();',
    '  perform public.fc_accounts_assert_content_editor();',
    '  v := public.fc_accounts_check_super_admin() or public.fc_accounts_check_content_editor() or public.fc_accounts_check_teacher();',
    "  v := public.fc_accounts_check_role('editor');",
    "  v := exists (select 1 from public.user_roles where user_id = (select auth.uid()) and role_code = 'teacher');",
    "  v := exists (select 1 from public.user_roles where user_id = p_actor and role_code in ('admin', 'super_admin'));",
  ].join('\n')
  const found = findRoleGates(schemas({ 'public/functions/x/fc_x_probe.sql': routine('fc_x_probe', body) }))
  assert.deepEqual(found.map((gate) => gate.why), [
    'calls fc_accounts_assert_admin_role',
    'calls fc_accounts_assert_content_editor',
    'calls fc_accounts_check_super_admin',
    'calls fc_accounts_check_role',
    'reads the role of the signed-in account or the actor',
    'reads the role of the signed-in account or the actor',
  ])
})

test('finds a role read through a variable that holds the signed-in account or the actor (c)', () => {
  const body = [
    '  v_user := (select auth.uid());',
    "  if exists (select 1 from public.user_roles where user_id = v_user and role_code = 'admin') then",
    '  end if;',
  ].join('\n')
  const found = findRoleGates(schemas({ 'public/functions/x/fc_x_alias.sql': routine('fc_x_alias', body) }))
  assert.deepEqual(found.map((gate) => [gate.line, gate.why]), [[6, 'reads the role of the signed-in account or the actor']])
})

test('finds a role read whose query spans lines (d)', () => {
  const body = [
    '  if exists (',
    '    select 1 from public.user_roles',
    '    where user_id = (select auth.uid())',
    "      and role_code in ('admin', 'super_admin')",
    '  ) then',
    '  end if;',
  ].join('\n')
  const found = findRoleGates(schemas({ 'public/functions/x/fc_x_lines.sql': routine('fc_x_lines', body) }))
  assert.deepEqual(found.map((gate) => [gate.line, gate.why]), [[8, 'reads the role of the signed-in account or the actor']])
})

test('finds a gate on the list of my roles (e) and on the role in the JWT (f)', () => {
  const root = schemas({
    'public/functions/x/fc_x_my_roles.sql': routine('fc_x_my_roles', "  if not ('admin' = any (public.fc_accounts_list_my_roles())) then\n  end if;"),
    'public/functions/x/fc_x_jwt.sql': routine('fc_x_jwt', "  if (auth.jwt() -> 'app_metadata' ->> 'role') <> 'admin' then\n  end if;"),
  })
  assert.deepEqual(findRoleGates(root).map((gate) => [gate.file, gate.why]), [
    ['public/functions/x/fc_x_jwt.sql', 'reads the role in the JWT (app_metadata)'],
    ['public/functions/x/fc_x_my_roles.sql', 'calls fc_accounts_list_my_roles'],
  ])
})

test('does not count a permission check, the role of a target account, or a routine kept on roles', () => {
  const root = schemas({
    'public/functions/x/fc_x_probe.sql': routine('fc_x_probe', [
      "  perform public.fc_accounts_assert_permission('audit.view');",
      "  if exists (select 1 from public.user_roles where user_id = p_target and role_code = 'super_admin') then",
      "  end if;",
    ].join('\n')),
    'public/functions/accounts/fc_accounts_check_admin.sql': routine('fc_accounts_check_admin', "  select 1 from public.user_roles where user_id = (select auth.uid()) and role_code in ('admin', 'super_admin');"),
    'public/functions/accounts/fc_accounts_list_my_roles.sql': routine('fc_accounts_list_my_roles', "  select role_code from public.user_roles where user_id = (select auth.uid()) and role_code in ('admin', 'super_admin');"),
  })
  assert.deepEqual(findRoleGates(root), [])
  assert.ok(KEEP_ROLE.has('fc_accounts_check_admin') && KEEP_ROLE.has('fc_accounts_list_my_roles'))
  assert.ok(!KEEP_ROLE.has('fc_ads_get_ad_config'), 'ads decide by permission since P5 5c (Q4)')
})

test('the real schemas: no gate decides by role name any more (P5 5a-2), so the check exits 0', () => {
  const check = spawnSync(process.execPath, [fileURLToPath(SCRIPT)], { encoding: 'utf8' })
  assert.equal(check.status, 0, check.stdout + check.stderr)
  assert.match(check.stdout, /^0 routine gate\(s\) still on roles/m)
})

test('exits 1 on a gate left on roles, and --report only lists it', () => {
  const root = schemas({ 'public/functions/admin/fc_admin_probe.sql': routine('fc_admin_probe', '  perform public.fc_accounts_assert_admin_role();') })
  const run = (args) => spawnSync(process.execPath, ['--input-type=module', '-e', `import { main } from ${JSON.stringify(SCRIPT.href)}; process.exitCode = main(${JSON.stringify(args)}, ${JSON.stringify(root)})`], { encoding: 'utf8' })
  const check = run([])
  assert.equal(check.status, 1)
  assert.match(check.stdout, /public\/functions\/admin\/fc_admin_probe\.sql:5 calls fc_accounts_assert_admin_role/)
  assert.equal(run(['--report']).status, 0)
})
