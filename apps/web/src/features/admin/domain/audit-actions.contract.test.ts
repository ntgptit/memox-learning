/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { AUDIT_ACTIONS } from './audit-log-filter'

const FUNCTIONS = new URL('../../../../../../supabase/schemas/public/functions/', import.meta.url)

const UNLABELLED_BEFORE_P3 = [
  'assignment.attempt_verified', 'assignment.grading_policy_changed', 'content.deck_moved', 'content.story_chapter_content_saved', 'content.story_chapter_created',
  'content.story_chapter_deleted', 'content.story_chapter_moved', 'content.story_chapter_status_changed', 'content.story_chapter_updated', 'content.story_decks_changed',
  'content.story_deleted', 'content.story_status_changed', 'content.story_term_disabled_changed', 'content.story_updated', 'exam.deleted',
  'exam.group_template_saved_as_new', 'exam.group_template_text_updated', 'exam.published', 'exam.reopened', 'exam.restored', 'exam.soft_deleted',
  'exam.unpublished', 'exam.vocabulary_set', 'org.created', 'org.member_left', 'org.owner_transferred', 'org.status_changed',
  'org.viewed', 'story.commenter_banned', 'story.commenter_unbanned', 'support.message_hidden',
]

function writtenAuditCodes(): Map<string, string> {
  const codes = new Map<string, string>()
  for (const domain of readdirSync(FUNCTIONS)) {
    for (const file of readdirSync(new URL(`${domain}/`, FUNCTIONS))) {
      const body = readFileSync(new URL(`${domain}/${file}`, FUNCTIONS), 'utf8')
      for (const match of body.matchAll(/fc_admin_write_audit\(\s*'([a-z_]+\.[a-z_]*[a-z])'/g)) codes.set(match[1] ?? '', `${domain}/${file}`)
    }
  }
  return codes
}

describe('audit codes the server writes', () => {
  const known = new Set<string>(AUDIT_ACTIONS)

  it('are all known to the audit page, apart from the ones unlabelled before P3', () => {
    const missing = [...writtenAuditCodes()].filter(([code]) => !known.has(code) && !UNLABELLED_BEFORE_P3.includes(code)).map(([code, file]) => `${code} (${file})`)
    expect(missing).toEqual([])
  })

  it('keeps the unlabelled list honest: a code that gets a label leaves it', () => {
    expect(UNLABELLED_BEFORE_P3.filter((code) => known.has(code))).toEqual([])
  })
})
