export type CoachLocale = 'vi' | 'en' | 'ko'
export type CoachFeature = 'coach' | 'writing'
export type CoachSkill = 'listening' | 'reading'

export const COACH_LOCALES: readonly CoachLocale[] = ['vi', 'en', 'ko']

export interface CoachVocabulary {
  term: string
  meaning: string
}

/** What the learner sees for one wrong answer; cached per version, question, answer and locale. */
export interface CoachPayload {
  whyWrong: string
  keyClue: string
  studyTip: string
  vocabulary: CoachVocabulary[]
}

export interface CoachQuestion {
  prompt: string
  options: string[]
  passage: string
  instruction: string
}

/** What fc_exams_check_coach_access gives when the learner may see the coach for the question. */
export interface CoachGrant {
  versionId: string
  questionRef: string
  skill: CoachSkill
  type: 'mcq' | 'fill'
  rightAnswer: unknown
  explanation: string
  /** Null while the listening group still has an unchecked question: nothing of it may reach the model or the shared cache. */
  transcript: string | null
  userAnswer: unknown
  /** Whether the learner's answer is right, decided by the database from the key. */
  isCorrect: boolean
  question: CoachQuestion
}

export type CoachAccess = ({ allowed: true } & CoachGrant) | { allowed: false; reason: string }

export interface CoachQuota {
  isPremium: boolean
  coachWeeklyLimit: number
  writingWeeklyLimit: number
  coachUsed: number
  writingUsed: number
  coachRemaining: number | null
  writingRemaining: number | null
}

/**
 * What fc_exams_reserve_coach_usage gives: a held weekly use (usageId), a refusal at the limit, or a duplicate (the same reference
 * was reserved less than 60 seconds ago, nothing spent). used, limit and remaining are read under the same lock.
 */
export interface UsageReservation {
  allowed: boolean
  duplicate: boolean
  usageId: string | null
  used: number
  remaining: number | null
  limit: number | null
  isPremium: boolean
}

/** What writing the shared cache did: written, already there (another request wrote the same row first), or failed. */
export type CacheWrite = 'written' | 'duplicate' | 'failed'

export interface CoachCacheKey {
  versionId: string
  questionRef: string
  answerFingerprint: string
  locale: CoachLocale
}

export interface CoachContext {
  locale: CoachLocale
  grant: CoachGrant
}

export type WritingCriterion = 'taskFulfillment' | 'coherence' | 'vocabularyGrammar' | 'mechanics'

export const WRITING_CRITERIA: readonly WritingCriterion[] = ['taskFulfillment', 'coherence', 'vocabularyGrammar', 'mechanics']

/** The AI rubric of a writing: each criterion and the overall score in percent (0..100), plus free comments. */
export interface WritingAiRubric {
  source: 'ai'
  overallPercent: number
  criteria: Record<WritingCriterion, number>
  comments: string[]
  locale: CoachLocale
}

export interface WritingTask {
  submissionId: string
  status: 'draft' | 'submitted' | 'graded'
  body: string
  charCount: number
  prompt: { taskNumber: number; title: string; prompt: string; chartData: unknown; minChars: number; maxChars: number }
}

/** The model behind the coach; absent when no API key is configured (the deterministic fallback answers then). */
export interface CoachLlm {
  explain(context: CoachContext): Promise<CoachPayload>
  gradeWriting(task: WritingTask, locale: CoachLocale): Promise<Omit<WritingAiRubric, 'source' | 'locale'>>
}

/** The database as the coach sees it: the access and quota routines run as the caller, the usage reservation, cache and rubric with the service role. */
export interface CoachDatabase {
  checkAccess(token: string, attemptId: string, questionRef: string): Promise<CoachAccess>
  quota(token: string): Promise<CoachQuota>
  readCache(key: CoachCacheKey): Promise<unknown>
  writeCache(key: CoachCacheKey, payload: CoachPayload): Promise<'written' | 'duplicate'>
  reserveUsage(userId: string, feature: CoachFeature, refId: string): Promise<UsageReservation>
  releaseUsage(usageId: string): Promise<void>
  readWriting(userId: string, submissionId: string): Promise<WritingTask | null>
  saveWritingRubric(submissionId: string, rubric: WritingAiRubric): Promise<void>
}

export interface Logger {
  info(event: string, fields?: Record<string, unknown>): void
  warn(event: string, fields?: Record<string, unknown>): void
  error(event: string, fields?: Record<string, unknown>): void
}
