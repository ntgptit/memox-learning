import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

import { cachedRemoteRead, clearRemoteReadCache, rememberRemoteRead } from '@/shared/hooks/remote-read-cache'

import { readHub } from './use-exam-hub-warm'
import { useRememberExamFormat } from './use-remember-exam-format'

const remember = vi.fn()
let backend: { rememberFormat?: typeof remember } = {}
vi.mock('./use-exam-backend', () => ({ useExamBackend: () => backend }))

beforeEach(() => {
  clearRemoteReadCache()
  remember.mockReset().mockResolvedValue('f2')
  backend = { rememberFormat: remember }
})

it('saves the visit once and moves the format in the hub already read, so the hub opens in the new order (TPK-CLI-65)', async () => {
  rememberRemoteRead(backend, readHub, { formats: ['kept'], recentFormatId: 'f1' })
  const { rerender } = renderHook(() => useRememberExamFormat({ examId: 'e1' }))
  rerender()
  await waitFor(() => expect(cachedRemoteRead(backend, readHub)?.value).toEqual({ formats: ['kept'], recentFormatId: 'f2' }))
  expect(remember).toHaveBeenCalledTimes(1)
  expect(remember).toHaveBeenCalledWith({ examId: 'e1' })
})

it('saves nothing before the page knows its exam, nor in a trial, whose backend keeps no history', () => {
  renderHook(() => useRememberExamFormat(null))
  expect(remember).not.toHaveBeenCalled()
  backend = {}
  expect(() => renderHook(() => useRememberExamFormat({ formatId: 'f1' }))).not.toThrow()
})
