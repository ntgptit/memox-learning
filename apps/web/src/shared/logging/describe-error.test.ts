import { describe, expect, it } from 'vitest'

import { describeError, describeErrorDetail } from './describe-error'

describe('describeError', () => {
  it('names an Error, passes a string through and serializes anything else', () => {
    expect(describeError(new TypeError('Failed to fetch'))).toBe('TypeError: Failed to fetch')
    expect(describeError('plain')).toBe('plain')
    expect(describeError({ code: 7 })).toBe('{"code":7}')
    expect(describeError(undefined)).toBe('undefined')
  })

  it('survives a value that cannot be serialized', () => {
    const loop: Record<string, unknown> = {}
    loop.self = loop
    expect(describeError(loop)).toBe('[object Object]')
  })
})

describe('describeErrorDetail', () => {
  it('adds the status, the code, the causes and the first stack frames of an error', () => {
    const refused = Object.assign(new Error('HTTP Unauthorized: token expired', { cause: new TypeError('socket closed', { cause: 'ECONNRESET' }) }), {
      status: 401,
      code: 'PSYNC_S2103',
    })
    refused.stack = ['Error: HTTP Unauthorized: token expired', '    at postStream (https://app.example/assets/remote.js:10:5)', 'connect@https://app.example/assets/sync.js:20:9'].join('\n')

    expect(describeErrorDetail(refused).split('\n')).toEqual([
      'Error: HTTP Unauthorized: token expired [status=401 code=PSYNC_S2103]',
      'caused by: TypeError: socket closed',
      'caused by: ECONNRESET',
      '  at postStream (remote.js:10:5)',
      '  connect@sync.js:20:9',
    ])
  })

  it('reads an error that crossed a worker boundary as a plain object, and nothing but its known fields', () => {
    const relayed = { name: 'PostgrestError', message: 'new row violates row-level security policy', code: '42501', details: 'Failing row contains (secret)' }

    expect(describeErrorDetail(relayed)).toBe('PostgrestError: new row violates row-level security policy [code=42501]')
  })

  it('keeps at most five stack frames and five causes', () => {
    const deep = new Error('top')
    deep.stack = ['Error: top', ...Array.from({ length: 9 }, (_, index) => `    at frame${index} (app.js:${index}:1)`)].join('\n')
    let innermost: Error = deep
    for (let index = 0; index < 8; index += 1) {
      const next = new Error(`cause ${index}`)
      innermost.cause = next
      innermost = next
    }

    const lines = describeErrorDetail(deep).split('\n')
    expect(lines.filter((line) => line.startsWith('caused by: '))).toHaveLength(5)
    expect(lines.filter((line) => line.startsWith('  at '))).toHaveLength(5)
  })

  it('summarizes anything that is not an error as describeError does', () => {
    expect(describeErrorDetail('plain')).toBe('plain')
    expect(describeErrorDetail({ code: 7 })).toBe('{"code":7}')
  })
})
