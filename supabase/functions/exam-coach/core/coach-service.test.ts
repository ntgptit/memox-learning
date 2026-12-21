import { describe, expect, it, vi } from 'vitest'

import { answerFingerprint, buildFallbackCoach, sanitizePayload } from './coach-fallback.ts'
import { createCoachService, MODEL_DEADLINE_MS, sanitizeRubric } from './coach-service.ts'
import type { CoachAccess, CoachCacheKey, CoachDatabase, CoachFeature, CoachLlm, CoachPayload, CoachQuota, UsageReservation, WritingTask } from './coach-types.ts'

const GRANT: CoachAccess = {
  allowed: true,
  versionId: 'v1',
  questionRef: 'q3',
  skill: 'listening',
  type: 'mcq',
  rightAnswer: 2,
  explanation: '남자는 버스를 타고 간다고 했습니다.',
  transcript: '여자: 어떻게 가요?\n남자: 오늘은 버스를 타고 가요. 지하철은 너무 복잡해요.',
  userAnswer: 1,
  isCorrect: false,
  question: { prompt: '남자는 무엇을 타고 갑니까?', options: ['지하철', '버스', '택시', '자전거'], passage: '', instruction: '듣고 고르십시오.' },
}

const FREE: CoachQuota = { isPremium: false, coachWeeklyLimit: 3, writingWeeklyLimit: 1, coachUsed: 1, writingUsed: 0, coachRemaining: 2, writingRemaining: 1 }
const MODEL_PAYLOAD: CoachPayload = { whyWrong: 'Trap: 지하철 is mentioned but rejected.', keyClue: '오늘은 버스를 타고 가요.', studyTip: 'Listen for the contrast.', vocabulary: [{ term: '복잡하다', meaning: 'crowded' }] }
const TASK: WritingTask = { submissionId: 's1', status: 'submitted', body: '저는 학생이다.', charCount: 8, prompt: { taskNumber: 53, title: 'Chart', prompt: 'Describe.', chartData: null, minChars: 200, maxChars: 300 } }

function fakeDb(overrides: Partial<CoachDatabase> = {}, limits: { coach: number; writing: number; premium?: boolean } = { coach: 2, writing: 1 }) {
  const cache = new Map<string, unknown>()
  const usage = new Map<string, { feature: CoachFeature; refId: string }>()
  const released: string[] = []
  const rubrics: unknown[] = []
  let next = 0
  const keyOf = (key: CoachCacheKey) => `${key.versionId}|${key.questionRef}|${key.answerFingerprint}|${key.locale}`
  const db: CoachDatabase = {
    checkAccess: vi.fn(async () => GRANT),
    quota: vi.fn(async () => FREE),
    readCache: vi.fn(async (key: CoachCacheKey) => cache.get(keyOf(key)) ?? null),
    writeCache: vi.fn(async (key: CoachCacheKey, payload: CoachPayload) => {
      if (cache.has(keyOf(key))) return 'duplicate' as const
      cache.set(keyOf(key), payload)
      return 'written' as const
    }),
    reserveUsage: vi.fn(async (_user: string, feature: CoachFeature, refId: string): Promise<UsageReservation> => {
      const held = [...usage.values()].filter((item) => item.feature === feature)
      const used = held.length
      const limit = limits[feature]
      const isPremium = limits.premium === true
      const remaining = (count: number) => (isPremium ? null : Math.max(0, limit - count))
      if (held.some((item) => item.refId === refId)) return { allowed: false, duplicate: true, usageId: null, used, remaining: remaining(used), limit, isPremium }
      if (!isPremium && used >= limit) return { allowed: false, duplicate: false, usageId: null, used, remaining: 0, limit, isPremium }
      const usageId = `u${++next}`
      usage.set(usageId, { feature, refId })
      return { allowed: true, duplicate: false, usageId, used: used + 1, remaining: remaining(used + 1), limit, isPremium }
    }),
    releaseUsage: vi.fn(async (usageId: string) => {
      usage.delete(usageId)
      released.push(usageId)
    }),
    readWriting: vi.fn(async () => TASK),
    saveWritingRubric: vi.fn(async (_id: string, rubric: unknown) => void rubrics.push(rubric)),
    ...overrides,
  }
  return { db, cache, usage, released, rubrics }
}

const logger = { info: vi.fn(), warn: vi.fn(), error: vi.fn() }
const llmReturning = (payload: unknown): CoachLlm => ({ explain: vi.fn(async () => payload as CoachPayload), gradeWriting: vi.fn(async () => ({ overallPercent: 0, criteria: { taskFulfillment: 120, coherence: 60, vocabularyGrammar: 40, mechanics: -5 }, comments: [' Use 이다 style. ', ''] })) })
const request = { userId: 'u1', token: 't', attemptId: 'a1', questionRef: 'q3', locale: 'en' as const }
const fingerprintOf = (overrides: Partial<Parameters<typeof answerFingerprint>[0]> = {}) =>
  answerFingerprint({ versionId: 'v1', questionRef: 'q3', locale: 'en', answer: 1, transcriptVisible: true, ...overrides })

describe('the exam coach', () => {
  it('generates with the model once, then serves the cache without spending the quota again', async () => {
    const { db, usage } = fakeDb()
    const llm = llmReturning(MODEL_PAYLOAD)
    const service = createCoachService({ db, llm, logger })
    const first = await service.explain(request)
    expect(first).toMatchObject({ source: 'model', payload: MODEL_PAYLOAD, quota: { coachUsed: 1, coachRemaining: 1, coachWeeklyLimit: 2 } })
    const second = await service.explain(request)
    expect(second.source).toBe('cache')
    expect(second.payload).toEqual(MODEL_PAYLOAD)
    expect(llm.explain).toHaveBeenCalledTimes(1)
    expect([...usage.values()]).toEqual([{ feature: 'coach', refId: `coach:${await fingerprintOf()}` }])
  })

  it('refuses a question whose answer is not revealed yet and never calls the model', async () => {
    const { db } = fakeDb({ checkAccess: vi.fn(async () => ({ allowed: false as const, reason: 'not_revealed' })) })
    const llm = llmReturning(MODEL_PAYLOAD)
    await expect(createCoachService({ db, llm, logger }).explain(request)).rejects.toMatchObject({ code: 'not_revealed', status: 403 })
    expect(llm.explain).not.toHaveBeenCalled()
    expect(db.readCache).not.toHaveBeenCalled()
  })

  it('stops a free learner when the reservation is refused but still serves the cache; premium has no limit', async () => {
    const { db, cache } = fakeDb({}, { coach: 0, writing: 1 })
    const llm = llmReturning(MODEL_PAYLOAD)
    const service = createCoachService({ db, llm, logger })
    await expect(service.explain(request)).rejects.toMatchObject({ code: 'quota_exceeded', status: 429 })
    expect(llm.explain).not.toHaveBeenCalled()
    cache.set(`v1|q3|${await fingerprintOf()}|en`, MODEL_PAYLOAD)
    await expect(service.explain(request)).resolves.toMatchObject({ source: 'cache' })
    const premium = fakeDb({}, { coach: 0, writing: 0, premium: true })
    await expect(createCoachService({ db: premium.db, llm: llmReturning(MODEL_PAYLOAD), logger }).explain(request)).resolves.toMatchObject({ source: 'model', quota: { isPremium: true, coachRemaining: null } })
  })

  it('reserves before the model so two calls at the last free use cannot both spend it', async () => {
    const { db, usage } = fakeDb({ checkAccess: vi.fn(async (_token: string, _attempt: string, ref: string) => ({ ...GRANT, questionRef: ref })) }, { coach: 1, writing: 1 })
    const service = createCoachService({ db, llm: llmReturning(MODEL_PAYLOAD), logger })
    const results = await Promise.allSettled([service.explain(request), service.explain({ ...request, questionRef: 'q4' })])
    expect(results.map((result) => result.status).sort()).toEqual(['fulfilled', 'rejected'])
    expect(usage.size).toBe(1)
  })

  it('answers with the deterministic fallback without a model or when the model fails, gives the reserved use back and caches nothing', async () => {
    const { db, usage, released } = fakeDb()
    const offline = await createCoachService({ db, llm: null, logger }).explain(request)
    expect(offline.source).toBe('fallback')
    expect(db.reserveUsage).not.toHaveBeenCalled()
    const failing: CoachLlm = { explain: vi.fn(async () => Promise.reject(new Error('down'))), gradeWriting: vi.fn() }
    const broken = await createCoachService({ db, llm: failing, logger }).explain(request)
    expect(broken.source).toBe('fallback')
    const garbage = await createCoachService({ db, llm: llmReturning({ nonsense: true }), logger }).explain(request)
    expect(garbage.source).toBe('fallback')
    expect(db.writeCache).not.toHaveBeenCalled()
    expect(released).toEqual(['u1', 'u2'])
    expect(usage.size).toBe(0)
  })

  it('never reads or writes the shared cache while the transcript of the listening group is locked', async () => {
    const { db, cache } = fakeDb({ checkAccess: vi.fn(async () => ({ ...GRANT, transcript: null })) })
    cache.set(`v1|q3|${await fingerprintOf()}|en`, { ...MODEL_PAYLOAD, keyClue: 'a clue from the transcript' })
    cache.set(`v1|q3|${await fingerprintOf({ transcriptVisible: false })}|en`, MODEL_PAYLOAD)
    const llm = llmReturning(MODEL_PAYLOAD)
    const result = await createCoachService({ db, llm, logger }).explain(request)
    expect(result.source).toBe('model')
    expect(db.readCache).not.toHaveBeenCalled()
    expect(db.writeCache).not.toHaveBeenCalled()
    const offline = await createCoachService({ db, llm: null, logger }).explain(request)
    expect(offline.payload.keyClue).not.toMatch(/남자:|지하철은/)
  })

  it('still delivers a generated explanation when the cache write fails', async () => {
    const { db, usage } = fakeDb({ writeCache: vi.fn(async () => Promise.reject(new Error('disk full'))) })
    const result = await createCoachService({ db, llm: llmReturning(MODEL_PAYLOAD), logger }).explain(request)
    expect(result).toMatchObject({ source: 'model', payload: MODEL_PAYLOAD })
    expect(usage.size).toBe(1)
  })

  it('never spends twice on the same request fired twice at once, even with room left', async () => {
    const { db, usage } = fakeDb({}, { coach: 3, writing: 1 })
    let finish: (payload: CoachPayload) => void = () => {}
    const llm: CoachLlm = { explain: vi.fn(() => new Promise<CoachPayload>((resolve) => { finish = resolve })), gradeWriting: vi.fn() }
    const service = createCoachService({ db, llm, logger })
    const first = service.explain(request)
    await vi.waitFor(() => expect(llm.explain).toHaveBeenCalledTimes(1))
    await expect(service.explain(request)).rejects.toMatchObject({ code: 'in_flight', status: 409 })
    finish(MODEL_PAYLOAD)
    const done = await first
    expect(done).toMatchObject({ source: 'model', quota: { coachUsed: 1, coachRemaining: 2, coachWeeklyLimit: 3 } })
    expect(done.quota.coachUsed + (done.quota.coachRemaining ?? 0)).toBe(done.quota.coachWeeklyLimit)
    expect(llm.explain).toHaveBeenCalledTimes(1)
    expect(usage.size).toBe(1)
  })

  it('serves the cache for free when a duplicate finds the explanation already written', async () => {
    const { db, cache, usage } = fakeDb({}, { coach: 3, writing: 1 })
    const key = `v1|q3|${await fingerprintOf()}|en`
    const readCache = vi.fn(async () => (readCache.mock.calls.length > 1 ? cache.get(key) ?? null : null))
    db.readCache = readCache
    usage.set('u0', { feature: 'coach', refId: `coach:${await fingerprintOf()}` })
    cache.set(key, MODEL_PAYLOAD)
    const llm = llmReturning(MODEL_PAYLOAD)
    const result = await createCoachService({ db, llm, logger }).explain(request)
    expect(result).toMatchObject({ source: 'cache', payload: MODEL_PAYLOAD, quota: { coachUsed: 1, coachRemaining: 2 } })
    expect(llm.explain).not.toHaveBeenCalled()
    expect(usage.size).toBe(1)
  })

  it('gives the use back when another request wrote the same cache row first', async () => {
    const { db, cache, usage, released } = fakeDb({}, { coach: 3, writing: 1 })
    const key = `v1|q3|${await fingerprintOf()}|en`
    db.readCache = vi.fn(async () => null)
    cache.set(key, MODEL_PAYLOAD)
    const result = await createCoachService({ db, llm: llmReturning(MODEL_PAYLOAD), logger }).explain(request)
    expect(result).toMatchObject({ source: 'model', quota: { coachUsed: 0, coachRemaining: 3, coachWeeklyLimit: 3 } })
    expect(released).toEqual(['u1'])
    expect(usage.size).toBe(0)
  })

  it('aborts a slow locked-transcript call before the 60s duplicate window expires and releases its credit', async () => {
    vi.useFakeTimers()
    try {
      expect(MODEL_DEADLINE_MS).toBeLessThan(60_000)
      const { db, usage, released } = fakeDb({ checkAccess: vi.fn(async () => ({ ...GRANT, transcript: null })) }, { coach: 2, writing: 1 })
      let resolveSlow: (payload: CoachPayload) => void = () => {}
      let markStarted: () => void = () => {}
      const started = new Promise<void>((resolve) => { markStarted = resolve })
      const slowLlm: CoachLlm = {
        explain: vi.fn(() => {
          markStarted()
          return new Promise<CoachPayload>((resolve) => { resolveSlow = resolve })
        }),
        gradeWriting: vi.fn(),
      }
      const service = createCoachService({ db, llm: slowLlm, logger })
      const pending = service.explain(request)
      await started
      await vi.advanceTimersByTimeAsync(MODEL_DEADLINE_MS)
      const first = await pending
      expect(first.source).toBe('fallback')
      expect(released).toEqual(['u1'])
      expect(usage.size).toBe(0)
      resolveSlow(MODEL_PAYLOAD)
      await vi.advanceTimersByTimeAsync(16_000)
      const retry = await createCoachService({ db, llm: llmReturning(MODEL_PAYLOAD), logger }).explain(request)
      expect(retry).toMatchObject({ source: 'model', quota: { coachUsed: 1, coachRemaining: 1 } })
      expect(usage.size).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('budgets the deadline from before reserveUsage so a slow reservation response cannot outlive the 60s window', async () => {
    vi.useFakeTimers()
    try {
      const { db, usage, released } = fakeDb({ checkAccess: vi.fn(async () => ({ ...GRANT, transcript: null })) }, { coach: 2, writing: 1 })
      const baseReserve = db.reserveUsage
      let finishReserve: () => void = () => {}
      let markReserveStarted: () => void = () => {}
      const reserveStarted = new Promise<void>((resolve) => { markReserveStarted = resolve })
      db.reserveUsage = vi.fn(async (user, feature, refId) => {
        const reserved = await baseReserve(user, feature, refId)
        const wait = new Promise<void>((resolve) => { finishReserve = resolve })
        markReserveStarted()
        await wait
        return reserved
      })
      let markModelStarted: () => void = () => {}
      const modelStarted = new Promise<void>((resolve) => { markModelStarted = resolve })
      const slowLlm: CoachLlm = {
        explain: vi.fn(() => {
          markModelStarted()
          return new Promise<CoachPayload>(() => {})
        }),
        gradeWriting: vi.fn(),
      }
      const service = createCoachService({ db, llm: slowLlm, logger })
      const pending = service.explain(request)
      await reserveStarted
      await vi.advanceTimersByTimeAsync(20_000)
      finishReserve()
      await modelStarted
      await vi.advanceTimersByTimeAsync(MODEL_DEADLINE_MS - 20_000)
      const first = await pending
      expect(first.source).toBe('fallback')
      expect(released).toEqual(['u1'])
      expect(usage.size).toBe(0)

      let markExpiredReserveStarted: () => void = () => {}
      const expiredReserveStarted = new Promise<void>((resolve) => { markExpiredReserveStarted = resolve })
      db.reserveUsage = vi.fn(async (user, feature, refId) => {
        const reserved = await baseReserve(user, feature, refId)
        const wait = new Promise<void>((resolve) => { setTimeout(resolve, MODEL_DEADLINE_MS) })
        markExpiredReserveStarted()
        await wait
        return reserved
      })
      const uncalledLlm = llmReturning(MODEL_PAYLOAD)
      const expired = createCoachService({ db, llm: uncalledLlm, logger }).explain(request)
      await expiredReserveStarted
      await vi.advanceTimersByTimeAsync(MODEL_DEADLINE_MS)
      await expect(expired).resolves.toMatchObject({ source: 'fallback' })
      expect(uncalledLlm.explain).not.toHaveBeenCalled()
      expect(usage.size).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('reinforces a right answer for free without the model', async () => {
    const { db } = fakeDb({ checkAccess: vi.fn(async () => ({ ...GRANT, userAnswer: 2, isCorrect: true })) })
    const llm = llmReturning(MODEL_PAYLOAD)
    const result = await createCoachService({ db, llm, logger }).explain(request)
    expect(result.source).toBe('fallback')
    expect(result.payload.whyWrong).toMatch(/^You answered this question correctly\./)
    expect(llm.explain).not.toHaveBeenCalled()
    expect(db.reserveUsage).not.toHaveBeenCalled()
  })
})

describe('the deterministic fallback coach', () => {
  it('names the chosen trap and the key, quotes the clue of the transcript and lists Korean words', () => {
    if (!GRANT.allowed) throw new Error('grant')
    const payload = buildFallbackCoach({ locale: 'en', grant: GRANT })
    expect(payload.whyWrong).toBe('You chose (1) 지하철, but the answer is (2) 버스. 남자는 버스를 타고 간다고 했습니다.')
    expect(payload.keyClue).toBe('남자: 오늘은 버스를 타고 가요.')
    expect(payload.studyTip).toMatch(/Replay/)
    expect(payload.vocabulary.map((item) => item.term)).toContain('버스')
    expect(payload.vocabulary.length).toBeLessThanOrEqual(6)
  })

  it('speaks the learner’s language and handles a blank or a fill answer', () => {
    if (!GRANT.allowed) throw new Error('grant')
    expect(buildFallbackCoach({ locale: 'vi', grant: { ...GRANT, userAnswer: null } }).whyWrong).toMatch(/^Bạn đã bỏ trống câu này\./)
    expect(buildFallbackCoach({ locale: 'ko', grant: { ...GRANT, type: 'fill', rightAnswer: ['서울'], userAnswer: '부산' } }).whyWrong).toMatch(/^"부산"/)
    expect(buildFallbackCoach({ locale: 'en', grant: { ...GRANT, transcript: '', explanation: 'See line two.' } }).keyClue).toBe('See line two.')
  })

  it('fingerprints answers with SHA-256 within the column limit and keeps payloads to their shape', async () => {
    const korean = await fingerprintOf({ answer: '가나다라마'.repeat(40) })
    expect(korean).toMatch(/^[0-9a-f]{64}$/)
    expect(new TextEncoder().encode(korean).length).toBeLessThanOrEqual(128)
    expect(await fingerprintOf({ answer: '  Seoul  City ' })).toBe(await fingerprintOf({ answer: 'seoul city' }))
    expect(await fingerprintOf({ answer: null })).toBe(await fingerprintOf({ answer: '  ' }))
    expect(await fingerprintOf({ answer: '가'.repeat(200) })).not.toBe(await fingerprintOf({ answer: '가'.repeat(201) }))
    expect(await fingerprintOf()).not.toBe(await fingerprintOf({ transcriptVisible: false }))
    expect(await fingerprintOf()).not.toBe(await fingerprintOf({ locale: 'vi' }))
    expect(await fingerprintOf()).not.toBe(await fingerprintOf({ answer: '1' }))
    expect(sanitizePayload({ whyWrong: ' a ', keyClue: 'b', studyTip: 'c', vocabulary: [{ term: 'x', meaning: 'y' }, { term: '' }, 'z'] })).toEqual({ whyWrong: 'a', keyClue: 'b', studyTip: 'c', vocabulary: [{ term: 'x', meaning: 'y' }] })
    expect(sanitizePayload({ vocabulary: [] })).toBeNull()
    expect(sanitizePayload([])).toBeNull()
  })
})

describe('AI writing feedback', () => {
  it('grades a submitted writing, saves the rubric clamped to 0..100 and spends the writing quota', async () => {
    const { db, usage, rubrics } = fakeDb()
    const result = await createCoachService({ db, llm: llmReturning(MODEL_PAYLOAD), logger }).gradeWriting({ userId: 'u1', token: 't', submissionId: 's1', locale: 'ko' })
    expect(result).toMatchObject({ source: 'model', rubric: { source: 'ai', criteria: { taskFulfillment: 100, coherence: 60, vocabularyGrammar: 40, mechanics: 0 }, overallPercent: 50, comments: ['Use 이다 style.'], locale: 'ko' }, quota: { writingRemaining: 0 } })
    expect(rubrics).toHaveLength(1)
    expect([...usage.values()]).toEqual([{ feature: 'writing', refId: 'writing:s1:ko' }])
    expect(rubrics[0]).toMatchObject({ locale: 'ko' })
  })

  it('gives the writing use back when the model or the save fails', async () => {
    const ask = { userId: 'u1', token: 't', submissionId: 's1', locale: 'vi' as const }
    const failing: CoachLlm = { explain: vi.fn(), gradeWriting: vi.fn(async () => Promise.reject(new Error('down'))) }
    const down = fakeDb()
    await expect(createCoachService({ db: down.db, llm: failing, logger }).gradeWriting(ask)).resolves.toMatchObject({ source: 'unavailable' })
    expect(down.usage.size).toBe(0)
    const broken = fakeDb({ saveWritingRubric: vi.fn(async () => Promise.reject(new Error('db down'))) })
    await expect(createCoachService({ db: broken.db, llm: llmReturning(MODEL_PAYLOAD), logger }).gradeWriting(ask)).rejects.toThrow('db down')
    expect(broken.released).toEqual(['u1'])
    expect(broken.usage.size).toBe(0)
  })

  it('says unavailable without a model, refuses drafts, other learners’ writing and a spent quota', async () => {
    const service = (overrides: Partial<CoachDatabase>, llm: CoachLlm | null = llmReturning(MODEL_PAYLOAD)) => createCoachService({ db: fakeDb(overrides).db, llm, logger })
    const ask = { userId: 'u1', token: 't', submissionId: 's1', locale: 'vi' as const }
    await expect(service({}, null).gradeWriting(ask)).resolves.toMatchObject({ source: 'unavailable' })
    await expect(service({ readWriting: vi.fn(async () => ({ ...TASK, status: 'draft' as const })) }).gradeWriting(ask)).rejects.toMatchObject({ code: 'conflict' })
    await expect(service({ readWriting: vi.fn(async () => null) }).gradeWriting(ask)).rejects.toMatchObject({ code: 'not_found' })
    await expect(createCoachService({ db: fakeDb({}, { coach: 3, writing: 0 }).db, llm: llmReturning(MODEL_PAYLOAD), logger }).gradeWriting(ask)).rejects.toMatchObject({ code: 'quota_exceeded', status: 429 })
  })

  it('refuses the same writing feedback asked twice at once without spending twice', async () => {
    const { db, usage } = fakeDb({}, { coach: 3, writing: 3 })
    type Graded = Awaited<ReturnType<CoachLlm['gradeWriting']>>
    let finish: (value: Graded) => void = () => {}
    const llm: CoachLlm = { explain: vi.fn(), gradeWriting: vi.fn(() => new Promise<Graded>((resolve) => { finish = resolve })) }
    const service = createCoachService({ db, llm, logger })
    const ask = { userId: 'u1', token: 't', submissionId: 's1', locale: 'en' as const }
    const first = service.gradeWriting(ask)
    await expect(service.gradeWriting(ask)).rejects.toMatchObject({ code: 'in_flight', status: 409 })
    finish({ overallPercent: 0, criteria: { taskFulfillment: 50, coherence: 50, vocabularyGrammar: 50, mechanics: 50 }, comments: [] })
    await expect(first).resolves.toMatchObject({ source: 'model', rubric: { locale: 'en' }, quota: { writingUsed: 1, writingRemaining: 2, writingWeeklyLimit: 3 } })
    expect(usage.size).toBe(1)
  })

  it('keeps the overall score equal to the mean of the criteria', () => {
    expect(sanitizeRubric({ overallPercent: 99, criteria: { taskFulfillment: 80, coherence: 70, vocabularyGrammar: 60, mechanics: 50 }, comments: [] }, 'en').overallPercent).toBe(65)
  })
})
