import { describe, expect, it } from 'vitest'

import { parseEbookAnswerEventResult } from './ebook-answer-result'

describe('parseEbookAnswerEventResult', () => {
  it.each(['accepted', 'conflict', 'duplicate'] as const)('reads the %s status with the row id', (status) => {
    expect(parseEbookAnswerEventResult({ id: 'u:c:b:i:1', status })).toEqual({ id: 'u:c:b:i:1', status })
  })

  it.each([null, '', 'u:c:b:i:1', { id: '', status: 'accepted' }, { id: 'x', status: 'saved' }, ['x']])(
    'refuses an answer it cannot tell apart (%j)',
    (data) => {
      expect(() => parseEbookAnswerEventResult(data)).toThrow(/Unexpected fc_ebooks_record_answer_event result/)
    },
  )
})
