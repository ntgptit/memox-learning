import { CardRepository } from '@/features/catalogue/data/card-repository'
import { DeckRepository } from '@/features/catalogue/data/deck-repository'
import { StudyDayRepository } from '@/features/stats/data/study-day-repository'
import { StudySessionRepository } from '@/features/study/data/study-session-repository'
import { LiveSqliteTestDatabase } from './live-sqlite-database'
import { localSchemaSql } from './local-schema'

export const OWNER = '00000000-0000-4000-8000-00000000000a'
export async function studyFixture() {
  const db = new LiveSqliteTestDatabase(localSchemaSql())
  await db.execute("INSERT INTO languages (id, code, name, text_direction) VALUES ('1', 'en', 'English', 'ltr'), ('2', 'vi', 'Vietnamese', 'ltr')")
  for (const [index, position] of [0, 1, 2, 3, 4, 5, 6, 7, 100].entries()) {
    await db.execute('INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent) VALUES (?, ?, ?, ?)', [`box-${position}`, position, position === 0 ? 0 : 86400000, index === 8 ? 100 : index * 10])
  }
  const deck = await new DeckRepository(db).create(OWNER, { firstName: 'Bộ kiểm thử', secondName: '', firstLanguageId: 1, secondLanguageId: 2, parentId: null })
  const repo = new CardRepository(db)
  const cards = []
  for (const word of ['first', 'second', 'third']) cards.push((await repo.create(OWNER, { deckId: deck.id, first: { text: word }, second: { text: `${word}-vi` } })).id)
  return { db, deck: deck.id, cards }
}
export async function progress(db: LiveSqliteTestDatabase, card: string, box: number, due = false) {
  await db.execute('UPDATE card_progress SET box_id = ?, last_answered_at = ? WHERE id = ?', [`box-${box}`, due ? '2020-01-01T00:00:00.000Z' : new Date().toISOString(), card])
}
export async function activity(db: LiveSqliteTestDatabase, cards: string[]) {
  const day = new StudyDayRepository()
  const context = { ownerId: OWNER, deviceId: 'device', now: new Date(), firstLanguageId: 1, secondLanguageId: 2 }
  await db.writeTransaction(async (tx) => {
    await day.recordAnswer(tx, context, { cardId: cards[0]!, kind: 'learn', correct: true, status: 'learning' })
    await day.recordAnswer(tx, context, { cardId: cards[1]!, kind: 'repeat', correct: true, status: 'learned' })
    await day.recordAnswer(tx, context, { cardId: cards[2]!, kind: 'repeat', correct: false, status: 'learning' })
    await day.addStudyTime(tx, context, 'learn', 120000)
    await day.addStudyTime(tx, context, 'repeat', 180000)
    await day.addAppTime(tx, context, 300000)
  })
}
export async function startSession(db: LiveSqliteTestDatabase, deck: string, cards: string[]) {
  return new StudySessionRepository(db).start(OWNER, deck, cards, ['review', 'fill'])
}
export async function answer(db: LiveSqliteTestDatabase, card: string, kind: 'learn' | 'repeat') {
  const day = new StudyDayRepository()
  const context = { ownerId: OWNER, deviceId: 'device', now: new Date(), firstLanguageId: 1, secondLanguageId: 2 }
  await db.writeTransaction(async (tx) => {
    await day.recordAnswer(tx, context, { cardId: card, kind, correct: true, status: kind === 'learn' ? 'learning' : 'repeated' })
    await day.addStudyTime(tx, context, kind, 60000)
    await day.addAppTime(tx, context, 60000)
  })
}
