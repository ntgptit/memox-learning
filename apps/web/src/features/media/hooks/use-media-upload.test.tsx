import { act, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { MediaRequestError, UPLOAD_ABORTED } from '../data/media-admin'
import { useSingleMediaUpload, useBatchMediaUpload } from './use-media-upload'

let client: object | null = {}
vi.mock('@/infrastructure/supabase/client', () => ({ getSupabaseClient: () => client }))
const upload = vi.fn()
vi.mock('@/shared/hooks/use-t', () => ({ useT: () => (key: string) => key }))
vi.mock('../data/media-admin', async original => ({
  ...await original<typeof import('../data/media-admin')>(), uploadMedia: (...args: unknown[]) => upload(...args),
}))
const first = new File(['first'], '1.png')
const second = new File(['second'], '2.png')

it('tracks progress, aborts cleanly and allows a retry in personal space', async () => {
  const done = vi.fn()
  const { result } = renderHook(() => useSingleMediaUpload('personal', 'image', done))
  client = null
  result.current.upload(first)
  expect(upload).not.toHaveBeenCalled()
  client = {}
  let fail!: (error: Error) => void
  const pending = new Promise<string>((_, reject) => { fail = reject })
  upload.mockReturnValueOnce(pending).mockRejectedValueOnce(new Error()).mockResolvedValue('id')
  act(() => result.current.upload(first))
  const options = upload.mock.calls[0]![3]
  expect(options.space).toBe('personal')
  act(() => options.onProgress(0.5))
  expect(result.current.sent).toBe(50)
  result.current.cancel()
  expect(options.signal.aborted).toBe(true)
  await act(async () => fail(new MediaRequestError(UPLOAD_ABORTED, 'cancelled')))
  expect(result.current.failure).toBeNull()
  await act(async () => result.current.upload(first))
  expect(result.current.failure).toBeTruthy()
  await act(async () => result.current.upload(first))
  expect(done).toHaveBeenCalledWith({ id: 'id', name: first.name, kind: 'image', status: 'draft' })
})

it('sorts by file name and returns only the completed uploads after a partial failure', async () => {
  const done = vi.fn()
  const { result } = renderHook(() => useBatchMediaUpload('system', 'image', done))
  upload.mockClear().mockResolvedValueOnce('one').mockRejectedValueOnce(new MediaRequestError('invalid', 'bad file')).mockRejectedValueOnce(new Error())
  await act(async () => result.current.upload([]))
  expect(upload).not.toHaveBeenCalled()
  await act(async () => result.current.upload([second, first]))
  expect(done).toHaveBeenCalledWith([{ file: first, ref: { id: 'one', name: first.name, kind: 'image', status: 'draft' } }])
  expect(result.current.progress).toBeNull()
  expect(result.current.failure).toBeTruthy()
  await act(async () => result.current.upload([second]))
  expect(done).toHaveBeenCalledOnce()
})
