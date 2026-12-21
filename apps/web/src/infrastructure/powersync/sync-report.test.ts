import { describe, expect, it } from 'vitest'

import { formatSyncReport, readSyncReport, tableSyncStates } from './sync-report'
import { recordUploadOutcome } from './upload-tally'

const noTally = { uploaded: new Map<string, number>(), rejected: new Map<string, { count: number; codes: string[] }>() }

describe('sync report', () => {
  it('lists every table of the app in its order, a missing count being zero', () => {
    const states = tableSyncStates(['decks', 'cards', 'study_days'], new Map([['cards', 240], ['decks', 12]]), new Map([['cards', 2]]), {
      uploaded: new Map([['decks', 3]]),
      rejected: new Map([['study_days', { count: 1, codes: ['23514'] }]]),
    })
    expect(states).toEqual([
      { table: 'decks', onDevice: 12, uploaded: 3, waiting: 0, rejected: 0, codes: [] },
      { table: 'cards', onDevice: 240, uploaded: 0, waiting: 2, rejected: 0, codes: [] },
      { table: 'study_days', onDevice: 0, uploaded: 0, waiting: 0, rejected: 1, codes: ['23514'] },
    ])
  })

  it('says how many tables are up to date, then one aligned line per table', () => {
    const states = tableSyncStates(['decks', 'cards', 'study_days'], new Map([['cards', 240], ['decks', 12]]), new Map([['cards', 2]]), {
      uploaded: new Map([['decks', 3]]),
      rejected: new Map([['study_days', { count: 1, codes: ['23514'] }]]),
    })
    const report = formatSyncReport(states)
    expect(report.message).toBe('sync succeeded: 1/3 tables up to date')
    expect(report.details.split('\n')).toEqual([
      '1/3 tables up to date',
      'rows on device · ↑ uploaded since the last report · wait: still queued · rej: refused by the server',
      '✓ decks       12 ↑3',
      '✗ cards      240 wait 2',
      '✗ study_days   0 rej 1',
      'refused: study_days 23514',
    ])
  })

  it('reads the counts of the database and takes its upload tally', async () => {
    const rowsFor = (sql: string): unknown[] =>
      sql.includes('ps_oplog') ? [{ table_name: 'decks', row_count: 5 }] : [{ table_name: 'decks', pending: 0 }, { table_name: null, pending: 1 }]
    const database = { getAll: async <T,>(sql: string) => rowsFor(sql) as T[] }
    recordUploadOutcome(database, { uploaded: ['decks'], rejected: [] })

    const first = await readSyncReport(database, ['decks', 'cards'])
    expect(first.details.split('\n').filter((line) => line.startsWith('✓') || line.startsWith('✗'))).toEqual(['✓ decks 5 ↑1', '✓ cards 0'])
    expect((await readSyncReport(database, ['decks'])).details.split('\n').at(-1)).toBe('✓ decks 5')
    expect(formatSyncReport(tableSyncStates([], new Map(), new Map(), noTally)).message).toBe('sync succeeded: 0/0 tables up to date')
  })
})
