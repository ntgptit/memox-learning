import { describe, expect, it } from 'vitest'

import { LiveSqliteTestDatabase } from '../../../../tests/live-sqlite-database'
import { localSchemaSql } from '../../../../tests/local-schema'
import { sameValue } from '../domain/session-origin'
import { answerQuestion } from '../domain/new-learning-session'
import { StudySessionRepository } from '../data/study-session-repository'

const DECK = '11111111-1111-4111-8111-111111111111'
const IDS = ['33333333-3333-4333-8333-333333333331', '33333333-3333-4333-8333-333333333332']
const OWNER = '00000000-0000-4000-8000-00000000000a'

describe('the stamp a tab keeps for its own saves', () => {
  it('equals the row read back, so the echo of a save is never taken for another device (AC-M12)', async () => {
    const repository = new StudySessionRepository(new LiveSqliteTestDatabase(localSchemaSql()))
    const started = await repository.start(OWNER, DECK, IDS, ['recall', 'fill'])
    expect(sameValue(started.state, (await repository.getOpen(started.id))!.state)).toBe(true)
    const next = answerQuestion({ ...started.state, pending: { cardId: IDS[0]!, revealed: true } }, 'correct').state
    const revision = await repository.save(started.id, next)
    const read = (await repository.getOpen(started.id))!
    expect(read.revision).toBe(revision)
    expect(sameValue(next, read.state)).toBe(true)
  })
})
