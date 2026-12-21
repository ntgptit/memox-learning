import { tableSearchValidator } from '@/shared/lib/table-state'

import { SOURCES_TABLE, TAGS_TABLE } from '@/features/content'
import { AUDIT_TABLE } from '@/features/admin'
import { DECKS_TABLE } from '@/features/content'
import { EXAMS_TABLE } from '@/features/exam-authoring'
import { LOG_ACCOUNTS_TABLE, LOG_ENTRIES_TABLE, LOG_ISSUES_TABLE } from '@/features/admin'
import { MEDIA_TABLE } from '@/features/media'
import { ORGS_TABLE } from '@/features/organizations'
import { ROLES_TABLE } from '@/features/accounts'
import { STORIES_TABLE } from '@/features/stories'
import { USERS_TABLE } from '@/features/accounts'

export const validateUsersSearch = tableSearchValidator(USERS_TABLE)
export const validateAuditSearch = tableSearchValidator(AUDIT_TABLE)
export const validateOrgsSearch = tableSearchValidator(ORGS_TABLE)
export const validateRolesSearch = tableSearchValidator(ROLES_TABLE)
export const validateTagsSearch = tableSearchValidator(TAGS_TABLE)
export const validateSourcesSearch = tableSearchValidator(SOURCES_TABLE)
export const validateMediaSearch = tableSearchValidator(MEDIA_TABLE)
export const validateDecksSearch = tableSearchValidator(DECKS_TABLE)
export const validateExamsSearch = tableSearchValidator(EXAMS_TABLE)
export const validateStoriesSearch = tableSearchValidator(STORIES_TABLE)

const validateLogAccounts = tableSearchValidator(LOG_ACCOUNTS_TABLE)
const validateLogEntries = tableSearchValidator(LOG_ENTRIES_TABLE)

export function validateLogsSearch(raw: Record<string, unknown>): Record<string, string | number | undefined> {
  return typeof raw['owner'] === 'string' && raw['owner'] !== '' ? validateLogEntries(raw) : validateLogAccounts(raw)
}

export const validateLogIssuesSearch = tableSearchValidator(LOG_ISSUES_TABLE)
