import assert from 'node:assert/strict'
import { test } from 'node:test'

import { buildAuthEmailPayload, parseCliArgs, syncSupabaseEmailTemplates } from './sync-supabase-email-templates.mjs'

test('buildAuthEmailPayload maps all 6 auth templates and 3 security notifications to Management API keys', () => {
  const payload = buildAuthEmailPayload()
  for (const name of ['confirmation', 'recovery', 'invite', 'email_change', 'magic_link', 'reauthentication']) {
    assert.equal(typeof payload[`mailer_subjects_${name}`], 'string')
    assert.ok(payload[`mailer_templates_${name}_content`].includes('<!DOCTYPE html>'))
  }
  for (const name of ['password_changed', 'email_changed', 'identity_linked']) {
    assert.equal(payload[`mailer_notifications_${name}_enabled`], true)
    assert.equal(typeof payload[`mailer_subjects_${name}_notification`], 'string')
    assert.ok(payload[`mailer_templates_${name}_notification_content`].includes('<!DOCTYPE html>'))
  }
  assert.equal(Object.keys(payload).length, 6 * 2 + 3 * 3)
})

test('syncSupabaseEmailTemplates supports dry-run without network or token, and sends PATCH when live', async () => {
  let called = false
  const dry = await syncSupabaseEmailTemplates({
    dryRun: true,
    fetchImpl: async () => {
      called = true
      return new Response('{}', { status: 200 })
    },
  })
  assert.equal(called, false)
  assert.equal(dry.dryRun, true)
  assert.equal(dry.keys.length, 21)

  let captured = null
  const live = await syncSupabaseEmailTemplates({
    projectRef: 'zrzibcjffwozemjlmdcp',
    accessToken: 'sbp_test_token',
    dryRun: false,
    fetchImpl: async (url, init) => {
      captured = { url, init }
      return new Response('{}', { status: 200 })
    },
  })
  assert.equal(live.dryRun, false)
  assert.equal(captured.url, 'https://api.supabase.com/v1/projects/zrzibcjffwozemjlmdcp/config/auth')
  assert.equal(captured.init.method, 'PATCH')
  assert.equal(captured.init.headers.Authorization, 'Bearer sbp_test_token')
  const parsedBody = JSON.parse(captured.init.body)
  assert.equal(parsedBody.mailer_notifications_password_changed_enabled, true)
})

test('syncSupabaseEmailTemplates rejects missing token or invalid project ref when not dry-run', async () => {
  await assert.rejects(() => syncSupabaseEmailTemplates({ projectRef: 'bad', accessToken: 'sbp_x' }), /project-ref/)
  await assert.rejects(() => syncSupabaseEmailTemplates({ projectRef: 'zrzibcjffwozemjlmdcp', accessToken: '' }), /SUPABASE_ACCESS_TOKEN/)
})

test('parseCliArgs parses --dry-run and --project-ref and rejects unknown flags', () => {
  assert.deepEqual(parseCliArgs(['--dry-run', '--project-ref', 'zrzibcjffwozemjlmdcp']), {
    dryRun: true,
    projectRef: 'zrzibcjffwozemjlmdcp',
  })
  assert.throws(() => parseCliArgs(['--unknown']), /Unknown argument/)
})
