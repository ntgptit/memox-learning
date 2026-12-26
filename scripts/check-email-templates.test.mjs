import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  checkEmailTemplates,
  EXPECTED_NOTIFICATIONS,
  EXPECTED_TEMPLATES,
  parseAuthEmailConfig,
  parseAuthEmailTemplates,
  validateTemplateHtml,
} from './check-email-templates.mjs'

test('all 9 configured Supabase Auth and security notification email templates pass validation', () => {
  const errors = checkEmailTemplates()
  assert.deepEqual(errors, [])
  assert.equal(Object.keys(EXPECTED_TEMPLATES).length, 6)
  assert.equal(Object.keys(EXPECTED_NOTIFICATIONS).length, 3)
})

test('parseAuthEmailConfig reads both template and notification sections and ignores comments', () => {
  const toml = `
# [auth.email.template.invite]
# subject = "Old"
# content_path = "./old.html"

[auth.email.template.confirmation]
subject = "Xác nhận email"
content_path = "./supabase/templates/confirmation.html"

[auth.email.notification.password_changed]
enabled = true
subject = "Mật khẩu đã đổi"
content_path = "./supabase/templates/password_changed.html"

[auth.sms]
enabled = false
`
  const parsed = parseAuthEmailConfig(toml)
  assert.deepEqual(parsed, {
    templates: {
      confirmation: {
        subject: 'Xác nhận email',
        content_path: './supabase/templates/confirmation.html',
      },
    },
    notifications: {
      password_changed: {
        enabled: true,
        subject: 'Mật khẩu đã đổi',
        content_path: './supabase/templates/password_changed.html',
      },
    },
  })
  assert.deepEqual(parseAuthEmailTemplates(toml), parsed.templates)
})

test('validateTemplateHtml catches missing variables, multilingual branches, inline svg, unbalanced Go tags, and forbidden motifs', () => {
  const bad = `<!DOCTYPE html><html lang="vi"><head><title>Test</title></head><body><svg></svg>🌸{{ if .Email }}hi</body></html>`
  const errors = validateTemplateHtml('confirmation', bad, EXPECTED_TEMPLATES.confirmation)
  assert.ok(errors.some((e) => e.includes('<svg>')))
  assert.ok(errors.some((e) => e.includes('forbidden')))
  assert.ok(errors.some((e) => e.includes('unbalanced Go template blocks')))
  assert.ok(errors.some((e) => e.includes('.ConfirmationURL')))
  assert.ok(errors.some((e) => e.includes('.Token')))
  assert.ok(errors.some((e) => e.includes('eq $lang "ko"')))
})
