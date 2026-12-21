import { describe, expect, it } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { parseTableState, tableStateToSearch } from '@/shared/lib/table-state'

import { AUDIT_ACTIONS, AUDIT_TABLE, auditPeriodStart, isAuditAction } from './audit-log-filter'

describe('audit actions', () => {
  it.each(['coins.adjusted', 'coin_plan.created', 'coin_plan.updated', 'ads.placement_changed', 'ads.unit_changed'])('knows %s, written by the server for coins and ads', (action) => {
    expect(isAuditAction(action)).toBe(true)
  })

  it.each(['premium.granted', 'premium.revoked', 'coin_plan.deleted', 'org.renamed'])('knows %s, written by the P2 RPCs (grant, revoke, plan delete, organization rename)', (action) => {
    expect(isAuditAction(action)).toBe(true)
    expect(AUDIT_ACTIONS).toContain(action)
  })

  it.each([
    'exam.type_created',
    'exam.type_updated',
    'exam.format_created',
    'exam.format_updated',
    'exam.frame_created',
    'exam.frame_updated',
    'exam.frame_versioned',
    'exam.frame_status_changed',
    'exam.frame_deleted',
    'exam.section_templates_saved',
  ])('knows %s, written by the P4 RPCs (exam types, formats, frames, section templates)', (action) => {
    expect(isAuditAction(action)).toBe(true)
    expect(AUDIT_ACTIONS).toContain(action)
  })

  it('does not know a code the server never writes', () => {
    expect(isAuditAction('coins.stolen')).toBe(false)
  })

  it('has a row label and a filter label, in both languages, for every action', () => {
    for (const locale of ['vi', 'en'] as const) {
      const messages = MESSAGES[locale] as Record<string, string>
      for (const action of AUDIT_ACTIONS) {
        expect(messages[`admin.audit.actions.${action}`], `${locale} filter label of ${action}`).toBeTruthy()
        if (action !== 'all') expect(messages[`admin.audit.action.${action}`], `${locale} row label of ${action}`).toBeTruthy()
      }
    }
  })
})

describe('AUDIT_TABLE', () => {
  it('reads the audit list from a URL: an action, a period, one account, the sort', () => {
    const state = parseTableState({ action: 'role.granted', period: '7d', target: 'u9', sort: 'actor.asc', q: 'admin' }, AUDIT_TABLE)
    expect(state).toMatchObject({ search: 'admin', filters: { action: 'role.granted', period: '7d', target: 'u9' }, sort: { key: 'actor', dir: 'asc' } })
    expect(tableStateToSearch(state, AUDIT_TABLE)).toEqual({ q: 'admin', action: 'role.granted', period: '7d', target: 'u9', sort: 'actor.asc' })
  })

  it('drops an action or a period the server does not know, and opens newest first', () => {
    const state = parseTableState({ action: 'coins.stolen', period: '1h', sort: 'reason.asc' }, AUDIT_TABLE)
    expect(state.filters).toEqual({})
    expect(state.sort).toEqual({ key: 'occurred', dir: 'desc' })
  })
})

describe('auditPeriodStart', () => {
  it('is the start of the period before now, and nothing when no period is chosen', () => {
    const now = new Date('2026-11-10T12:00:00.000Z')
    expect(auditPeriodStart('24h', now)).toBe('2026-11-09T12:00:00.000Z')
    expect(auditPeriodStart(undefined, now)).toBeNull()
  })
})
