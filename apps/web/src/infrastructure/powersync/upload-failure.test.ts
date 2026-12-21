import { describe, expect, it } from 'vitest'

import { asThrownUploadFailure, PostgrestUploadError } from './upload-failure'

describe('asThrownUploadFailure', () => {
  it('keeps a real Error as it is', () => {
    const error = new TypeError('Failed to fetch')
    expect(asThrownUploadFailure(error)).toBe(error)
  })

  it('turns a PostgREST error object into an Error with its message and code, without the row details', () => {
    const failure = asThrownUploadFailure({ message: 'duplicate key', code: '23505', details: 'Key (id)=(x)', hint: null })
    expect(failure).toBeInstanceOf(PostgrestUploadError)
    expect(failure).toMatchObject({ name: 'PostgrestError', message: 'duplicate key', code: '23505' })
    expect(failure).not.toHaveProperty('details')
  })

  it('gives an empty code when the object has none', () => {
    expect(asThrownUploadFailure({ message: 'TypeError: Failed to fetch' })).toMatchObject({ code: '' })
  })

  it('leaves values that are not error objects alone', () => {
    expect(asThrownUploadFailure('boom')).toBe('boom')
    expect(asThrownUploadFailure(null)).toBeNull()
    const plain = { reason: 'x' }
    expect(asThrownUploadFailure(plain)).toBe(plain)
  })
})
