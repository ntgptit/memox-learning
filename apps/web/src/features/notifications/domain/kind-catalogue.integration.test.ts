/// <reference types="node" />
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { MANDATORY_NOTIFICATION_KINDS } from './category-setting'
import { NOTIFICATION_CATEGORIES } from './inbox'
import { KIND_MESSAGES } from './notification-view'

const migration = new URL('../../../../../../supabase/schemas/public/functions/notifications/fc_notifications_get_kind_info.sql', import.meta.url)
const entries = [...readFileSync(migration, 'utf8').matchAll(/^\s*\('([a-z_]+\.[a-z_]+)', '(\w+)', (true|false), (true|false), (true|false), (true|false)\),?$/gm)].map((match) => ({
  kind: match[1] ?? '',
  category: match[2] ?? '',
  mandatory: match[5] === 'true',
}))

describe('the kind catalogue in SQL and the app', () => {
  it('lists every kind of docs/product/features/notifications.md section 4', () => {
    expect(entries).toHaveLength(35)
  })

  it('puts every kind in a group the app knows', () => {
    for (const entry of entries) expect(NOTIFICATION_CATEGORIES, entry.kind).toContain(entry.category)
  })

  it('has a message for every kind of the catalogue, and none for a kind that is not in it', () => {
    expect(new Set(entries.map((entry) => entry.kind))).toEqual(new Set(Object.keys(KIND_MESSAGES)))
  })

  it('marks the same kinds as impossible to switch off', () => {
    expect(new Set(entries.filter((entry) => entry.mandatory).map((entry) => entry.kind))).toEqual(MANDATORY_NOTIFICATION_KINDS)
  })
})
