import assert from 'node:assert/strict'
import { test } from 'node:test'

import { checkEmailTemplates, EXPECTED_TEMPLATES, parseAuthEmailTemplates, validateTemplateHtml } from './check-email-templates.mjs'

test('all configured Supabase Auth email templates in the repo pass validation', () => {
  const errors = checkEmailTemplates()
  assert.deepEqual(errors, [])
})

test('parseAuthEmailTemplates reads all auth.email.template sections and ignores commented blocks', () => {
  const toml = `
# [auth.email.template.invite]
# subject = "Old"
# content_path = "./old.html"

[auth.email.template.confirmation]
subject = "Xác nhận email"
content_path = "./supabase/templates/confirmation.html"

[auth.sms]
enabled = false
`
  assert.deepEqual(parseAuthEmailTemplates(toml), {
    confirmation: {
      subject: 'Xác nhận email',
      content_path: './supabase/templates/confirmation.html',
    },
  })
})

test('validateTemplateHtml catches missing variables, inline svg, unbalanced Go tags, and forbidden motifs', () => {
  const bad = `<!DOCTYPE html><html lang="vi"><head><title>Test</title></head><body><svg></svg>🌸{{ if .Email }}hi</body></html>`
  const errors = validateTemplateHtml('confirmation', bad, EXPECTED_TEMPLATES.confirmation)
  assert.ok(errors.some((e) => e.includes('<svg>')))
  assert.ok(errors.some((e) => e.includes('forbidden')))
  assert.ok(errors.some((e) => e.includes('unbalanced Go template blocks')))
  assert.ok(errors.some((e) => e.includes('.ConfirmationURL')))
})
