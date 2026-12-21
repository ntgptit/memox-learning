import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ExamBackend } from '../data/exam-backend'

import { readResumeMirror, useExamResume } from './use-exam-resume'

function backendWith(saveResumeState: ExamBackend['saveResumeState']): ExamBackend {
  return { saveResumeState } as unknown as ExamBackend
}

function resume(backend: ExamBackend, ref: string) {
  const { result } = renderHook(() => useExamResume('att-1', backend, () => ref, () => false))
  act(() => result.current.seed('q1', {}))
  return result
}

afterEach(() => localStorage.clear())

describe('useExamResume', () => {
  it('keeps the open question on the device at once, so a reload before the database write finishes still finds it', () => {
    const result = resume(backendWith(() => new Promise<void>(() => {})), 'q7')
    act(() => window.dispatchEvent(new Event('pagehide')))
    expect(readResumeMirror('att-1')).toEqual({ ref: 'q7', positions: {} })
    expect(result.current).toBeDefined()
  })

  it('drops the device copy once the database has the same place', async () => {
    const save = vi.fn().mockResolvedValue(undefined)
    const result = resume(backendWith(save), 'q7')
    await act(async () => {
      await result.current.persist('q7', true)
    })
    expect(save).toHaveBeenCalledWith('att-1', 'q7', {})
    expect(readResumeMirror('att-1')).toBeNull()
  })

  it('ignores a device copy that is not a place', () => {
    localStorage.setItem('studybloom.exam.resume.v1.att-1', '{"ref":3}')
    expect(readResumeMirror('att-1')).toBeNull()
  })
})
