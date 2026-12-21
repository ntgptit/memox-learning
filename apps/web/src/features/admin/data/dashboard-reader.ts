import type { SupabaseClient } from '@supabase/supabase-js'

export interface DashboardDay {
  day: string
  sessions: number
  activeLearners: number
  newCards: number
}

export type DashboardRecentKind = 'exam' | 'ebook' | 'curatedDeck' | 'story'

export interface DashboardRecentItem {
  kind: DashboardRecentKind
  id: string
  title: string
  status: string
  updatedAt: string
}

export interface DashboardStats {
  computedAt: string
  accountsTotal: number
  accountsNew7d: number
  accountsNewPrev7d: number | null
  accountsNew30d: number
  accountsDeactivated: number
  learnersActiveToday: number
  learnersActive7d: number
  learnersActivePrev7d: number | null
  learnersActive30d: number
  decksTotal: number
  cardsTotal: number
  cardsNew30d: number
  sessions7d: number
  sessionsPrev7d: number | null
  sessions30d: number
  examAttempts7d: number
  examAttemptsPrev7d: number | null
  ebookReads7d: number
  ebookReadsPrev7d: number | null
  deviceErrors24h: number
  deviceWarnings24h: number
  questionsInReview: number
  examsDraft: number
  supportWaiting: number
  commentsReported: number
  examReportsOpen: number
  ebooksDraft: number
  mediaDraft: number
  recentItems: readonly DashboardRecentItem[]
  daily: readonly DashboardDay[]
}

interface DashboardRecentRecord {
  kind?: unknown
  id?: unknown
  title?: unknown
  status?: unknown
  updated_at?: unknown
}

interface DashboardRecord {
  computed_at: string
  accounts_total: number
  accounts_new_7d: number
  accounts_new_prev_7d?: number
  accounts_new_30d: number
  accounts_deactivated: number
  learners_active_today: number
  learners_active_7d: number
  learners_active_prev_7d?: number
  learners_active_30d: number
  decks_total: number
  cards_total: number
  cards_new_30d: number
  sessions_7d?: number
  sessions_prev_7d?: number
  sessions_30d: number
  exam_attempts_7d?: number
  exam_attempts_prev_7d?: number
  ebook_reads_7d?: number
  ebook_reads_prev_7d?: number
  device_errors_24h: number
  device_warnings_24h: number
  questions_in_review: number
  exams_draft: number
  support_waiting?: number
  comments_reported?: number
  exam_reports_open?: number
  ebooks_draft?: number
  media_draft?: number
  recent_items?: readonly DashboardRecentRecord[] | null
  daily?: readonly { day: string; sessions: number; active_learners: number; new_cards: number }[] | null
}

const RECENT_KIND: Readonly<Record<string, DashboardRecentKind>> = {
  exam: 'exam',
  ebook: 'ebook',
  curated_deck: 'curatedDeck',
  story: 'story',
}

function dayOnly(day: string): string {
  return day.slice(0, 10)
}

function count(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function countOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function list<T>(value: readonly T[] | null | undefined): readonly T[] {
  return Array.isArray(value) ? value : []
}

function recentItem(record: DashboardRecentRecord): DashboardRecentItem | null {
  const kind = typeof record.kind === 'string' ? RECENT_KIND[record.kind] : undefined
  if (kind === undefined || typeof record.id !== 'string' || typeof record.updated_at !== 'string') return null
  return {
    kind,
    id: record.id,
    title: typeof record.title === 'string' ? record.title : '',
    status: typeof record.status === 'string' ? record.status : '',
    updatedAt: record.updated_at,
  }
}

export function dashboardRecentItems(records: readonly DashboardRecentRecord[] | null | undefined): DashboardRecentItem[] {
  if (!Array.isArray(records)) return []
  return records.flatMap((record) => recentItem(record) ?? [])
}

export async function readDashboardStats(client: SupabaseClient): Promise<DashboardStats> {
  const { data, error } = await client.rpc('fc_admin_get_dashboard_stats')
  if (error) throw error
  const record = data as DashboardRecord
  return {
    computedAt: record.computed_at,
    accountsTotal: count(record.accounts_total),
    accountsNew7d: count(record.accounts_new_7d),
    accountsNewPrev7d: countOrNull(record.accounts_new_prev_7d),
    accountsNew30d: count(record.accounts_new_30d),
    accountsDeactivated: count(record.accounts_deactivated),
    learnersActiveToday: count(record.learners_active_today),
    learnersActive7d: count(record.learners_active_7d),
    learnersActivePrev7d: countOrNull(record.learners_active_prev_7d),
    learnersActive30d: count(record.learners_active_30d),
    decksTotal: count(record.decks_total),
    cardsTotal: count(record.cards_total),
    cardsNew30d: count(record.cards_new_30d),
    sessions7d: count(record.sessions_7d),
    sessionsPrev7d: countOrNull(record.sessions_prev_7d),
    sessions30d: count(record.sessions_30d),
    examAttempts7d: count(record.exam_attempts_7d),
    examAttemptsPrev7d: countOrNull(record.exam_attempts_prev_7d),
    ebookReads7d: count(record.ebook_reads_7d),
    ebookReadsPrev7d: countOrNull(record.ebook_reads_prev_7d),
    deviceErrors24h: count(record.device_errors_24h),
    deviceWarnings24h: count(record.device_warnings_24h),
    questionsInReview: count(record.questions_in_review),
    examsDraft: count(record.exams_draft),
    supportWaiting: count(record.support_waiting),
    commentsReported: count(record.comments_reported),
    examReportsOpen: count(record.exam_reports_open),
    ebooksDraft: count(record.ebooks_draft),
    mediaDraft: count(record.media_draft),
    recentItems: dashboardRecentItems(record.recent_items),
    daily: list(record.daily).map((point) => ({ day: dayOnly(point.day), sessions: point.sessions, activeLearners: point.active_learners, newCards: point.new_cards })),
  }
}
