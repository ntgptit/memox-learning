import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { redirectFailures, redirectOf } from './verify-screen-redirect.mjs'

describe('a row measures the route it was asked for', () => {
  it('no redirect when the page is still on the asked path (a query, a trailing slash or a hash does not count)', () => {
    assert.equal(redirectOf('/study', 'http://127.0.0.1:4173/study'), null)
    assert.equal(redirectOf('/study/', 'http://127.0.0.1:4173/study'), null)
    assert.equal(redirectOf('/search?q=ne', 'http://127.0.0.1:4173/search?q=ne&tab=all'), null)
    assert.equal(redirectOf('/admin/exams/e1?write=true', 'http://localhost:4173/admin/exams/e1'), null)
    assert.equal(redirectOf('/login', 'http://localhost:4173/login#top'), null)
  })

  // PR #767 review: `verify:screen --route /study --final yes` without --signed-in printed RESULT: clean on the sign-in page.
  it('a route that ended on another path (the sign-in page) is a redirect', () => {
    assert.deepEqual(redirectOf('/study', 'http://127.0.0.1:4173/login?redirect=%2Fstudy'), { asked: '/study', landed: '/login' })
    assert.deepEqual(redirectOf('/decks/d1', 'http://127.0.0.1:4173/decks'), { asked: '/decks/d1', landed: '/decks' })
  })

  it('a redirect fails the row and names both paths; no redirect, or an overflow-only row without the field, adds nothing', () => {
    const [failure, ...rest] = redirectFailures({ redirect: { asked: '/study', landed: '/login' } })
    assert.equal(rest.length, 0)
    assert.match(failure, /asked for \/study but the app moved to \/login/)
    assert.deepEqual(redirectFailures({ redirect: null }), [])
    assert.deepEqual(redirectFailures({}), [])
  })
})
