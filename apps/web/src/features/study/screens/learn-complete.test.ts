// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react'
import { createIntl } from 'react-intl'
import { describe, expect, it, vi } from 'vitest'

import { MESSAGES, type AppLocale } from '@/l10n/messages'
import type { useT } from '@/shared/hooks/use-t'

import { localSchemaSql } from '../../../../tests/local-schema'
import { SqliteTestDatabase } from '../../../../tests/sqlite-test-database'

import { learnCompleteContent, reviewTargetOf, useFirstReviewMs } from './learn-complete'

class WatchedDatabase extends SqliteTestDatabase {
  onChangeWithCallback(): () => void {
    return () => undefined
  }
}

const BOX_MS: Record<number, number> = { 0: 0, 1: 129_600_000, 2: 259_200_000, 3: 604_800_000, 4: 1_209_600_000, 5: 2_592_000_000, 6: 5_184_000_000, 7: 7_776_000_000 }

async function boxes(positions: readonly number[]): Promise<WatchedDatabase> {
  const database = new WatchedDatabase(localSchemaSql())
  for (const position of positions) {
    await database.execute("INSERT INTO srs_boxes (id, position, review_interval_ms, progress_percent, wrong_answer_action, updated_at) VALUES (?, ?, ?, 0, 'move_to_first_box', 'old')", [`box-${position}`, position, BOX_MS[position]])
  }
  return database
}

const t = ((id: string, values?: Record<string, unknown>) => (values === undefined ? id : `${id} ${JSON.stringify(values)}`)) as unknown as ReturnType<typeof useT>
const back = { to: '/decks/$deckId', params: { deckId: 'deck-1' } } as const

function complete(left: { newCount: number; dueCount: number } | null, scope: Parameters<typeof reviewTargetOf>[0] = 'deck-1', firstReviewMs: number | null = null, translate = t) {
  const onContinue = vi.fn()
  const content = learnCompleteContent({ t: translate, learned: 5, minutes: 3, left, scope, back, onContinue, firstReviewMs })
  if (content.kind !== 'complete') throw new Error('not the end of the round')
  return { ...content.complete, onContinue }
}

describe('learnCompleteContent (SCR-C-LEARN-COMPLETE)', () => {
  it('offers to learn on while new cards are left (ACT-C-LEARN-COMPLETE-CONTINUE), Xong second', () => {
    const end = complete({ newCount: 12, dueCount: 4 })
    expect(end.title).toBe('study.complete.titleCount {"count":5}')
    expect(end.primary.label).toBe('study.complete.continueCount {"count":12}')
    end.primary.onClick?.()
    expect(end.onContinue).toHaveBeenCalledTimes(1)
    expect(end.secondary?.label).toBe('study.complete.done')
  })

  it('all new cards learned with cards due: says so, no Tiếp tục, Ôn tập leads to the review of the deck (ST-C-LEARN-COMPLETE-ALL-LEARNED, ACT-C-LEARN-COMPLETE-REVIEW)', () => {
    const end = complete({ newCount: 0, dueCount: 4 })
    expect(end.title).toBe('study.complete.allLearnedTitle')
    expect(end.body).toContain('study.complete.allLearnedBody')
    expect(end.primary.label).toBe('study.complete.review {"count":4}')
    expect(end.primary.link).toMatchObject({ to: '/decks/$deckId/review', params: { deckId: 'deck-1' } })
    expect(end.secondary?.link).toMatchObject(back)
    expect([end.primary.label, end.secondary?.label]).not.toContain('study.complete.continue')
  })

  it('all new cards learned and nothing due: Xong is the only way on', () => {
    const end = complete({ newCount: 0, dueCount: 0 })
    expect(end.title).toBe('study.complete.allLearnedTitle')
    expect(end.primary.label).toBe('study.complete.done')
    expect(end.secondary).toBeUndefined()
  })

  it('reviews the root of a language pair from the root', () => {
    const end = complete({ newCount: 0, dueCount: 2 }, { firstLanguageId: 3, secondLanguageId: 7 })
    expect(end.primary.link).toMatchObject({ to: '/decks/review', search: { first: 3, second: 7 } })
  })

  it('keeps the plain Học tiếp until the counts are read', () => {
    const end = complete(null)
    expect(end.title).toBe('study.complete.titleCount {"count":5}')
    expect(end.primary.label).toBe('study.complete.continue')
  })

  it('promises the first review after the interval box 1 holds, rounded up to days as Settings shows it (UI-C-006)', () => {
    expect(complete({ newCount: 2, dueCount: 0 }, 'deck-1', 129_600_000).body).toBe('study.complete.note {"days":2}')
    expect(complete({ newCount: 0, dueCount: 0 }, 'deck-1', 129_600_000).body).toContain('study.complete.note {"days":2}')
    expect(complete({ newCount: 2, dueCount: 0 }, 'deck-1', null).body).toBe('study.complete.note {"days":1}')
  })

  it.each([
    ['vi', 129_600_000, 'Đã qua đủ các game và vào hộp 1. Lần ôn đầu sau 2 ngày.'],
    ['vi', null, 'Đã qua đủ các game và vào hộp 1. Lần ôn đầu sau 1 ngày.'],
    ['en', 129_600_000, 'They passed every game and moved to Box 1. Their first review is in 2 days.'],
    ['en', null, 'They passed every game and moved to Box 1. Their first review is in 1 day.'],
  ] as const)('says the promise in %s for a box 1 interval of %s ms', (locale, firstReviewMs, said) => {
    const intl = createIntl({ locale, messages: MESSAGES[locale as AppLocale] })
    const real = ((id: string, values?: Record<string, unknown>) => intl.formatMessage({ id }, values as never)) as unknown as ReturnType<typeof useT>
    expect(complete({ newCount: 2, dueCount: 0 }, 'deck-1', firstReviewMs, real).body).toBe(said)
  })

  it('reads the interval box 1 holds, not another box, for the promise (UI-C-006)', async () => {
    const database = await boxes([0, 1, 2, 3, 4, 5, 6, 7])
    const { result } = renderHook(() => useFirstReviewMs(database))
    await waitFor(() => expect(result.current).toBe(129_600_000))
  })

  it('has no interval to promise until the boxes are on the device', async () => {
    const database = await boxes([])
    const { result } = renderHook(() => useFirstReviewMs(database))
    await new Promise((settled) => setTimeout(settled, 100))
    expect(result.current).toBeNull()
  })
})
