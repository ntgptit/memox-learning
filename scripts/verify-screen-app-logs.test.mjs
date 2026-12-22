import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { APP_LOG_ALLOW } from './app-log-allow.mjs'
import { appLogFailures, logRunId } from './verify-screen-app-logs.mjs'

describe('appLogFailures', () => {
  it('fails a warning the app logged through its logger', () => {
    assert.deepEqual(appLogFailures([{ type: 'warning', text: '[exam-read] reading the result failed' }], []), ['[exam-read] reading the result failed'])
  })

  it('keeps the first line of a warning that carries an error', () => {
    assert.deepEqual(appLogFailures([{ type: 'warning', text: '[sync] upload failed Error: boom\n    at x (a.js:1:2)' }], []), ['[sync] upload failed Error: boom'])
  })

  it('leaves info, log and error lines alone (errors have the console column)', () => {
    assert.deepEqual(
      appLogFailures([{ type: 'info', text: '[a] b' }, { type: 'log', text: '[a] b' }, { type: 'debug', text: '[a] b' }, { type: 'error', text: '[a] b' }], []),
      [],
    )
  })

  it('leaves a warning that is not an app log line', () => {
    assert.deepEqual(appLogFailures([{ type: 'warning', text: 'Download the React DevTools for a better development experience' }], []), [])
  })

  it('leaves a line of the allow list, for the kind of run it names', () => {
    const allow = [{ pattern: /^\[sync-indicator\] sync connection failed/, reason: 'the fake session has no backend', signedInOnly: true }]
    const message = { type: 'warning', text: '[sync-indicator] sync connection failed' }
    assert.deepEqual(appLogFailures([message], allow, { signedIn: true }), [])
    assert.deepEqual(appLogFailures([message], allow, { signedIn: false }), ['[sync-indicator] sync connection failed'])
  })
})

describe('APP_LOG_ALLOW', () => {
  it('gives each entry a reason', () => {
    for (const entry of APP_LOG_ALLOW) {
      assert.ok(entry.pattern instanceof RegExp)
      assert.ok(typeof entry.reason === 'string' && entry.reason.length > 10, String(entry.pattern))
    }
  })

  it('allows cut-backend error-recipe class RPC warnings and admin media-url unreachable warnings only when signed in', () => {
    const allowed = [
      '[server-read] reading the display name failed ClassError: class rpc failed: unknown',
      '[server-read] reading the class failed ClassError: class rpc failed: unknown',
      '[server-read] reading the class members failed ClassError: class rpc failed: unknown',
      '[server-read] reading the class assignments failed ClassError: class rpc failed: unknown',
      '[server-read] reading the assignment results failed ClassError: class rpc failed: unknown',
      '[server-read] reading my exams failed ClassError: class rpc failed: unknown',
      '[admin-media-urls] reading the address of a file failed MediaRequestError: The media service could not be reached.',
    ].map((text) => ({ type: 'warning', text }))
    assert.deepEqual(appLogFailures(allowed, APP_LOG_ALLOW, { signedIn: true }), [])
    assert.equal(appLogFailures(allowed, APP_LOG_ALLOW, { signedIn: false }).length, allowed.length)
    assert.deepEqual(
      appLogFailures([{ type: 'warning', text: '[admin-media-urls] reading the address of a file failed MediaRequestError: forbidden' }], APP_LOG_ALLOW, { signedIn: true }),
      ['[admin-media-urls] reading the address of a file failed MediaRequestError: forbidden'],
    )
  })
})

describe('logRunId', () => {
  it('names the script, the branch and the time of the run', () => {
    assert.equal(logRunId('verify-site', 'claude/x', 1766052000000), 'verify-site:claude/x:1766052000000')
    assert.equal(logRunId('verify-screen', '', 1), 'verify-screen:unknown:1')
  })
})
