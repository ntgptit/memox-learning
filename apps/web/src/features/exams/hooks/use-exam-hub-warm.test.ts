import { describe, expect, it, vi } from 'vitest'

import type { ExamBackend } from '../data/exam-backend'
import { readHub } from './use-exam-hub-warm'

const NO_READINESS = { attempts: [], levelBands: [], weakGroups: [] }

function backend(readReadiness?: ExamBackend['readReadiness']): ExamBackend {
  return {
    listFormats: async () => [
      { id: 'f1', code: 'topik_i', name: 'TOPIK I', skills: [], levelMin: 1, levelMax: 2, examCount: 1 },
      { id: 'f2', code: 'topik_ii', name: 'TOPIK II', skills: [], levelMin: 3, levelMax: 6, examCount: 0 },
    ],
    listMyAttempts: async () => [],
    readHomeSummary: async () => ({ running: null, openExamCount: 1, closedAttemptCount: 0 }),
    listPublished: async () => [],
    readReadiness,
  } as unknown as ExamBackend
}

describe('readHub', () => {
  it('reads the readiness of every format in the same pass as the hub, once', async () => {
    const readReadiness = vi.fn(async (formatIds: readonly string[]) => Object.fromEntries(formatIds.map((id) => [id, NO_READINESS])))
    const hub = await readHub(backend(readReadiness))
    expect(readReadiness).toHaveBeenCalledTimes(1)
    expect(readReadiness).toHaveBeenCalledWith(['f1', 'f2'])
    expect(hub.readiness).toEqual({ f1: NO_READINESS, f2: NO_READINESS })
  })

  it('has no readiness on a backend that cannot read it', async () => {
    expect((await readHub(backend())).readiness).toEqual({})
  })
})
