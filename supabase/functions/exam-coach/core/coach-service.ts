import { answerFingerprint, buildFallbackCoach, sanitizePayload } from './coach-fallback.ts'
import {
  WRITING_CRITERIA,
  type CoachCacheKey,
  type CoachDatabase,
  type CoachLlm,
  type CoachLocale,
  type CoachPayload,
  type CacheWrite,
  type CoachFeature,
  type CoachQuota,
  type Logger,
  type UsageReservation,
  type WritingAiRubric,
  type WritingCriterion,
} from './coach-types.ts'
import { CoachError } from './errors.ts'

export type CoachSource = 'cache' | 'model' | 'fallback'

export interface ExplainRequest {
  userId: string
  token: string
  attemptId: string
  questionRef: string
  locale: CoachLocale
}

export interface ExplainResult {
  source: CoachSource
  payload: CoachPayload
  quota: CoachQuota
}

export interface WritingRequest {
  userId: string
  token: string
  submissionId: string
  locale: CoachLocale
}

export type WritingResult = { source: 'model'; rubric: WritingAiRubric; quota: CoachQuota } | { source: 'unavailable'; quota: CoachQuota }

export interface CoachService {
  quota(token: string): Promise<CoachQuota>
  explain(request: ExplainRequest): Promise<ExplainResult>
  gradeWriting(request: WritingRequest): Promise<WritingResult>
}

export const MODEL_DEADLINE_MS = 45_000

export interface CoachServiceDeps {
  db: CoachDatabase
  llm: CoachLlm | null
  logger: Logger
  deadlineMs?: number
}

function withDeadline<T>(work: Promise<T>, deadlineMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('model_deadline_exceeded')), deadlineMs)
    work.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      },
    )
  })
}

/** The quota as the reservation read it under its lock: used and remaining always come from the same count. */
export function quotaOf(quota: CoachQuota, feature: CoachFeature, reservation: UsageReservation): CoachQuota {
  const { isPremium, used, remaining, limit } = reservation
  if (feature === 'coach') return { ...quota, isPremium, coachUsed: used, coachRemaining: remaining, coachWeeklyLimit: limit ?? quota.coachWeeklyLimit }
  return { ...quota, isPremium, writingUsed: used, writingRemaining: remaining, writingWeeklyLimit: limit ?? quota.writingWeeklyLimit }
}

/** A held use after it was given back: one fewer used, one more remaining. */
function givenBack(reservation: UsageReservation): UsageReservation {
  return { ...reservation, usageId: null, used: Math.max(0, reservation.used - 1), remaining: reservation.remaining === null ? null : reservation.remaining + 1 }
}

const IN_FLIGHT = 'The same request is already being prepared. Try again in a moment.'

const percent = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.min(100, Math.max(0, value))) : 0)

/** Keeps a model's rubric within 0..100 per criterion, with an overall score that matches them and at most six short comments. */
export function sanitizeRubric(raw: Omit<WritingAiRubric, 'source' | 'locale'>, locale: CoachLocale): WritingAiRubric {
  const criteria = Object.fromEntries(WRITING_CRITERIA.map((name) => [name, percent(raw.criteria?.[name])])) as Record<WritingCriterion, number>
  const overall = Math.round(WRITING_CRITERIA.reduce((sum, name) => sum + criteria[name], 0) / WRITING_CRITERIA.length)
  const comments = (Array.isArray(raw.comments) ? raw.comments : [])
    .filter((comment): comment is string => typeof comment === 'string')
    .map((comment) => comment.replace(/\s+/g, ' ').trim().slice(0, 400))
    .filter((comment) => comment !== '')
    .slice(0, 6)
  return { source: 'ai', overallPercent: overall, criteria, comments, locale }
}

export function createCoachService({ db, llm, logger, deadlineMs = MODEL_DEADLINE_MS }: CoachServiceDeps): CoachService {
  const release = async (reservation: UsageReservation): Promise<UsageReservation> => {
    if (reservation.usageId === null) return reservation
    try {
      await db.releaseUsage(reservation.usageId)
      return givenBack(reservation)
    } catch (error) {
      logger.error('coach.release_failed', { reason: error instanceof Error ? error.message : 'unknown' })
      return reservation
    }
  }

  const writeCacheSafely = async (key: CoachCacheKey, payload: CoachPayload): Promise<CacheWrite> => {
    try {
      return await db.writeCache(key, payload)
    } catch (error) {
      logger.warn('coach.cache_write_failed', { reason: error instanceof Error ? error.message : 'unknown' })
      return 'failed'
    }
  }

  return {
    quota: (token) => db.quota(token),

    async explain({ userId, token, attemptId, questionRef, locale }) {
      const access = await db.checkAccess(token, attemptId, questionRef)
      if (!access.allowed) throw new CoachError('not_revealed', 'Check the question or submit the attempt first.')
      const context = { locale, grant: access }
      const quota = await db.quota(token)
      if (access.isCorrect) return { source: 'fallback', payload: buildFallbackCoach(context), quota }
      const transcriptVisible = access.transcript !== null
      const key: CoachCacheKey = {
        versionId: access.versionId,
        questionRef: access.questionRef,
        answerFingerprint: await answerFingerprint({ versionId: access.versionId, questionRef: access.questionRef, locale, answer: access.userAnswer, transcriptVisible }),
        locale,
      }
      if (transcriptVisible) {
        const cached = sanitizePayload(await db.readCache(key))
        if (cached !== null) return { source: 'cache', payload: cached, quota }
      }
      if (llm === null) return { source: 'fallback', payload: buildFallbackCoach(context), quota }
      const reserveStartedAt = Date.now()
      const reservation = await db.reserveUsage(userId, 'coach', `coach:${key.answerFingerprint}`)
      if (reservation.duplicate) {
        const cached = transcriptVisible ? sanitizePayload(await db.readCache(key)) : null
        if (cached !== null) return { source: 'cache', payload: cached, quota: quotaOf(quota, 'coach', reservation) }
        throw new CoachError('in_flight', IN_FLIGHT)
      }
      if (!reservation.allowed) throw new CoachError('quota_exceeded', 'The free AI coach explanations of this week are used up.')
      const remainingBudgetMs = deadlineMs - (Date.now() - reserveStartedAt)
      let payload: CoachPayload | null = null
      if (remainingBudgetMs > 0) {
        try {
          payload = sanitizePayload(await withDeadline(llm.explain(context), remainingBudgetMs))
        } catch (error) {
          logger.warn('coach.model_failed', { reason: error instanceof Error ? error.name : 'unknown' })
        }
      } else {
        logger.warn('coach.reserve_deadline_exceeded', { elapsedMs: Date.now() - reserveStartedAt })
      }
      if (payload === null) {
        return { source: 'fallback', payload: buildFallbackCoach(context), quota: quotaOf(quota, 'coach', await release(reservation)) }
      }
      const written = transcriptVisible ? await writeCacheSafely(key, payload) : 'failed'
      logger.info('coach.generated', { questionRef: key.questionRef, locale, cached: written })
      const kept = written === 'duplicate' ? await release(reservation) : reservation
      return { source: 'model', payload, quota: quotaOf(quota, 'coach', kept) }
    },

    async gradeWriting({ userId, token, submissionId, locale }) {
      const task = await db.readWriting(userId, submissionId)
      if (task === null) throw new CoachError('not_found', 'Unknown writing submission.')
      if (task.status === 'draft') throw new CoachError('conflict', 'Submit the writing before asking for AI feedback.')
      const quota = await db.quota(token)
      if (llm === null) return { source: 'unavailable', quota }
      const reserveStartedAt = Date.now()
      const reservation = await db.reserveUsage(userId, 'writing', `writing:${submissionId}:${locale}`)
      if (reservation.duplicate) throw new CoachError('in_flight', IN_FLIGHT)
      if (!reservation.allowed) throw new CoachError('quota_exceeded', 'The free AI writing feedback of this week is used up.')
      const remainingBudgetMs = deadlineMs - (Date.now() - reserveStartedAt)
      if (remainingBudgetMs <= 0) {
        logger.warn('writing.reserve_deadline_exceeded', { elapsedMs: Date.now() - reserveStartedAt })
        return { source: 'unavailable', quota: quotaOf(quota, 'writing', await release(reservation)) }
      }
      let rubric: WritingAiRubric
      try {
        rubric = sanitizeRubric(await withDeadline(llm.gradeWriting(task, locale), remainingBudgetMs), locale)
      } catch (error) {
        logger.warn('writing.model_failed', { reason: error instanceof Error ? error.name : 'unknown' })
        return { source: 'unavailable', quota: quotaOf(quota, 'writing', await release(reservation)) }
      }
      try {
        await db.saveWritingRubric(task.submissionId, { ...rubric, locale })
      } catch (error) {
        await release(reservation)
        throw error
      }
      return { source: 'model', rubric, quota: quotaOf(quota, 'writing', reservation) }
    },
  }
}
