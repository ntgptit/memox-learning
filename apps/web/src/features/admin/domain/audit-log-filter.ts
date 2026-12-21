import type { TableSpec } from '@/shared/lib/table-state'

import { periodStart as clientLogPeriodStart, type ClientLogPeriod } from './client-log-filter'

export type ContentAuditAction = 'content.tag_created' | 'content.tag_updated' | 'content.tag_archived' | 'content.tag_restored' | 'content.source_created' | 'content.source_updated' | 'content.source_archived' | 'content.source_restored' | 'content.media_added' | 'content.media_published' | 'content.media_unpublished' | 'content.media_deleted' | 'content.deck_created' | 'content.deck_updated' | 'content.deck_status_changed' | 'content.deck_deleted' | 'content.deck_imported' | 'exam.format_saved' | 'exam.blueprint_created' | 'exam.blueprint_updated' | 'exam.blueprint_status_changed' | 'exam.blueprint_deleted' | 'exam.type_created' | 'exam.type_updated' | 'exam.format_created' | 'exam.format_updated' | 'exam.frame_created' | 'exam.frame_updated' | 'exam.frame_versioned' | 'exam.frame_status_changed' | 'exam.frame_deleted' | 'exam.section_templates_saved' | 'question.group_saved' | 'question.saved' | 'question.status_changed' | 'question.deleted' | 'question.group_deleted' | 'question.cloned' | 'question.group_cloned'
export type MonetizationAuditAction = 'coins.adjusted' | 'coin_plan.created' | 'coin_plan.updated' | 'coin_plan.deleted' | 'premium.granted' | 'premium.revoked' | 'ads.placement_changed' | 'ads.unit_changed'
export type OrganizationAuditAction = 'org.renamed'
export type ReferenceAuditAction = 'reference.language_created' | 'reference.language_updated' | 'reference.language_genders_changed' | 'reference.part_of_speech_created' | 'reference.part_of_speech_updated' | 'reference.gender_created' | 'reference.gender_updated' | 'media.rule_created' | 'media.rule_updated' | 'media.rule_deleted'
export type AuditAction = 'role.granted' | 'role.revoked' | 'role.created' | 'role.updated' | 'role.deleted' | 'user.deactivated' | 'user.reactivated' | 'user.deleted' | 'user.profile_updated' | 'user.invited' | 'user.password_reset_requested' | 'setting.changed' | 'setting.details_changed' | 'client_log_issue.set_status' | ContentAuditAction | MonetizationAuditAction | OrganizationAuditAction | ReferenceAuditAction
export type AuditActionFilter = 'all' | AuditAction
export type AuditPeriod = Exclude<ClientLogPeriod, '1h'>

const AUDIT_ACTION_CODES: readonly AuditAction[] = ['role.granted', 'role.revoked', 'role.created', 'role.updated', 'role.deleted', 'user.deactivated', 'user.reactivated', 'user.deleted', 'user.profile_updated', 'user.invited', 'user.password_reset_requested', 'setting.changed', 'content.tag_created', 'content.tag_updated', 'content.tag_archived', 'content.tag_restored', 'content.source_created', 'content.source_updated', 'content.source_archived', 'content.source_restored', 'content.media_added', 'content.media_published', 'content.media_unpublished', 'content.media_deleted', 'content.deck_created', 'content.deck_updated', 'content.deck_status_changed', 'content.deck_deleted', 'content.deck_imported', 'exam.format_saved', 'exam.blueprint_created', 'exam.blueprint_updated', 'exam.blueprint_status_changed', 'exam.blueprint_deleted', 'exam.type_created', 'exam.type_updated', 'exam.format_created', 'exam.format_updated', 'exam.frame_created', 'exam.frame_updated', 'exam.frame_versioned', 'exam.frame_status_changed', 'exam.frame_deleted', 'exam.section_templates_saved', 'question.group_saved', 'question.saved', 'question.status_changed', 'question.deleted', 'question.group_deleted', 'question.cloned', 'question.group_cloned', 'coins.adjusted', 'coin_plan.created', 'coin_plan.updated', 'coin_plan.deleted', 'premium.granted', 'premium.revoked', 'ads.placement_changed', 'ads.unit_changed', 'org.renamed', 'reference.language_created', 'reference.language_updated', 'reference.language_genders_changed', 'reference.part_of_speech_created', 'reference.part_of_speech_updated', 'reference.gender_created', 'reference.gender_updated', 'media.rule_created', 'media.rule_updated', 'media.rule_deleted', 'setting.details_changed', 'client_log_issue.set_status']

export function isAuditAction(action: string): action is AuditAction {
  return AUDIT_ACTION_CODES.includes(action as AuditAction)
}

export const AUDIT_ACTIONS: readonly AuditActionFilter[] = ['all', ...AUDIT_ACTION_CODES]
export const AUDIT_PERIODS: readonly AuditPeriod[] = ['24h', '7d', '30d']

export const AUDIT_TABLE: TableSpec = {
  filters: [
    { id: 'action', accepts: isAuditAction },
    { id: 'period', accepts: (value) => (AUDIT_PERIODS as readonly string[]).includes(value) },
    { id: 'target' },
  ],
  sortKeys: ['occurred', 'actor', 'action'],
  defaultSort: { key: 'occurred', dir: 'desc' },
}

export function auditPeriodStart(period: AuditPeriod | undefined, now: Date): string | null {
  return period === undefined ? null : clientLogPeriodStart(period, now)
}

export function shortId(id: string): string {
  return id.slice(0, 8)
}
