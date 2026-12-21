import assert from 'node:assert/strict'
import { test } from 'node:test'

import { readMapping, renameText } from './rename-routines.mjs'

const mapping = new Map([
  ['my_roles', 'fc_accounts_list_my_roles'],
  ['is_super_admin', 'fc_accounts_check_super_admin'],
  ['notify', 'fc_notifications_create_notification'],
  ['exam_create', 'fc_exams_create_exam'],
  ['exam_list_frames', 'fc_exams_list_frames'],
  ['exam_list_frames_for_level', 'fc_exams_list_frames_for_level'],
])
const rename = (text, file = 'apps/web/src/a.ts') => renameText(text, file, mapping)

test('reads old_name and new_name from the mapping csv', () => {
  const read = readMapping('old_name,schema,new_name,domain\nmy_roles,public,fc_accounts_list_my_roles,accounts\n')
  assert.equal(read.get('my_roles'), 'fc_accounts_list_my_roles')
})

test('renames a string that is exactly the name, keeping its quotes', () => {
  assert.equal(rename("client.rpc('my_roles')").text, "client.rpc('fc_accounts_list_my_roles')")
  assert.equal(rename('client.rpc("my_roles", {})').text, 'client.rpc("fc_accounts_list_my_roles", {})')
  assert.equal(rename('x(`exam_create`)').changes[0].rule, 'quoted')
})

test('renames a request address and a regex of one', () => {
  assert.equal(rename("fetch('https://x.supabase.co/rest/v1/rpc/my_roles')").text, "fetch('https://x.supabase.co/rest/v1/rpc/fc_accounts_list_my_roles')")
  assert.equal(rename('page.route(/supabase\\.co\\/rest\\/v1\\/rpc\\/my_roles/, handler)').changes[0].rule, 'url')
})

test('renames one alternative inside a regex of addresses, and a whole-name regex', () => {
  assert.equal(rename('route(/rpc\\/(exam_create|my_roles)(\\?|$)/)').text, 'route(/rpc\\/(fc_exams_create_exam|fc_accounts_list_my_roles)(\\?|$)/)')
  assert.equal(rename('await page.unroute(/my_roles/)').changes[0].rule, 'regex')
})

test('renames a mock key only in a test or e2e file', () => {
  assert.equal(rename('  my_roles: () => [],', 'apps/web/e2e/fixture.ts').text, '  fc_accounts_list_my_roles: () => [],')
  const inSource = rename('  my_roles: () => [],', 'apps/web/src/a.ts')
  assert.equal(inSource.changes.length, 0)
  assert.equal(inSource.refused.length, 1)
})

test('renames a name inside a message, a test title and a comment', () => {
  assert.equal(rename("throw new Error(`bad my_roles result: ${x}`)").changes[0].rule, 'text')
  assert.equal(rename("it('reads my_roles and passes a refusal on', () => {})").changes[0].rule, 'text')
  assert.equal(rename('// the roles come from my_roles() (public.user_roles)').text, '// the roles come from fc_accounts_list_my_roles() (public.user_roles)')
  assert.equal(rename('/** The roles through `my_roles`. */').changes[0].rule, 'quoted')
})

test('keeps the two names that are ordinary words here', () => {
  const method = rename('private notify() { this.notify() }')
  assert.equal(method.text, 'private notify() { this.notify() }')
  assert.equal(method.kept.length, 2)
  const field = rename('  is_super_admin: boolean\n  isSuperAdmin: record.is_super_admin,')
  assert.equal(field.changes.length, 0)
  assert.equal(field.kept.length, 2)
  assert.equal(rename('// it creates a notification (notify) once').changes.length, 0)
})

test('still renames is_super_admin and notify when the form says it is a routine', () => {
  assert.equal(rename("client.rpc('is_super_admin')").text, "client.rpc('fc_accounts_check_super_admin')")
  assert.equal(rename('page.route(/rpc\\/is_super_admin/)').text, 'page.route(/rpc\\/fc_accounts_check_super_admin/)')
  assert.equal(rename("client.rpc('notify')").text, "client.rpc('fc_notifications_create_notification')")
})

test('refuses a mention in a form it does not know, and says where', () => {
  const result = rename('const a = 1\nconst role = my_roles + 1')
  assert.equal(result.changes.length, 0)
  assert.deepEqual(result.refused.map(({ line, name }) => [line, name]), [[2, 'my_roles']])
})

test('matches whole names only, longest first', () => {
  assert.equal(rename("client.rpc('exam_list_frames_for_level')").text, "client.rpc('fc_exams_list_frames_for_level')")
  assert.equal(rename("client.rpc('exam_list_frames')").text, "client.rpc('fc_exams_list_frames')")
  assert.equal(rename("const my_roles_cache = 'my_roles_v2'").changes.length, 0)
})

test('running it twice changes nothing more (a new name contains the old one)', () => {
  const once = rename("client.rpc('my_roles') // my_roles()")
  const twice = rename(once.text)
  assert.equal(twice.text, once.text)
  assert.equal(twice.changes.length, 0)
  assert.equal(twice.refused.length, 0)
})
