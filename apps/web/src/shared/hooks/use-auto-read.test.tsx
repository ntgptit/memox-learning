import { act, renderHook } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { speak } from '@/shared/lib/speech'

import type { SpeechJob } from '@/shared/lib/speech'

import { useAutoRead, useAutoReadStore, useReadAloud } from './use-auto-read'

class Utterance {
  lang = ''
  rate = 1
  readonly text: string
  constructor(text: string) { this.text = text }
}

describe('automatic vocabulary reading', () => {
  const spoken: Utterance[] = []
  const cancel = vi.fn()
  beforeEach(() => {
    vi.useFakeTimers()
    spoken.length = 0
    cancel.mockClear()
    useAutoReadStore.setState({ enabled: false })
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('speechSynthesis', { speak: (u: Utterance) => spoken.push(u), cancel, getVoices: () => [{ lang: 'ko-KR' }, { lang: 'en-US' }] })
  })
  afterEach(() => {
    useAutoReadStore.setState({ enabled: false })
    vi.clearAllTimers()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('is off by default, reads the vocabulary on enable/change and cancels on disable or exit', () => {
    const { rerender, unmount } = renderHook(({ text }) => useAutoRead(text, 'ko'), { initialProps: { text: '뛰다' } })
    act(() => vi.advanceTimersByTime(0))
    expect(spoken).toHaveLength(0)
    act(() => useAutoReadStore.setState({ enabled: true }))
    act(() => vi.advanceTimersByTime(0))
    expect(spoken.map((u) => [u.text, u.lang])).toEqual([['뛰다', 'ko']])
    rerender({ text: '뛰다' })
    act(() => vi.advanceTimersByTime(0))
    expect(spoken).toHaveLength(1)
    rerender({ text: '걷다' })
    expect(cancel).toHaveBeenCalledTimes(1)
    act(() => vi.advanceTimersByTime(0))
    expect(spoken[1]?.text).toBe('걷다')
    act(() => useAutoReadStore.setState({ enabled: false }))
    expect(cancel).toHaveBeenCalledTimes(2)
    act(() => useAutoReadStore.setState({ enabled: true }))
    act(() => vi.advanceTimersByTime(0))
    unmount()
    expect(cancel).toHaveBeenCalledTimes(3)
  })

  it('stops automatic speech on exit even after the speaker button queues a manual reading', () => {
    useAutoReadStore.setState({ enabled: true })
    const { unmount } = renderHook(() => useAutoRead('뛰다', 'ko'))
    act(() => vi.advanceTimersByTime(0))
    speak('뛰다', 'ko')
    unmount()
    expect(cancel).toHaveBeenCalledOnce()
  })

  it('speaks once in StrictMode and discards a card left before the reading starts', () => {
    useAutoReadStore.setState({ enabled: true })
    const { rerender, unmount } = renderHook(({ text }) => useAutoRead(text, 'ko'), {
      initialProps: { text: '뛰다' }, wrapper: StrictMode,
    })
    rerender({ text: '걷다' })
    act(() => vi.advanceTimersByTime(0))
    expect(spoken.map((u) => u.text)).toEqual(['걷다'])
    unmount()
  })
})

describe('automatic reading without a voice (useAutoRead, AC-S1)', () => {
  it('does not speak a language the device cannot read, and speaks it when a voice is there', () => {
    vi.useFakeTimers()
    const spoken: string[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('speechSynthesis', { speak: (u: Utterance) => spoken.push(u.text), cancel: vi.fn(), getVoices: () => [{ lang: 'ko-KR' }] })
    useAutoReadStore.setState({ enabled: true })
    const { rerender } = renderHook(({ text, lang }) => useAutoRead(text, lang), { initialProps: { text: 'harvest', lang: 'en' } })
    act(() => vi.advanceTimersByTime(0))
    expect(spoken).toEqual([])
    rerender({ text: '뛰다', lang: 'ko' })
    act(() => vi.advanceTimersByTime(0))
    expect(spoken).toEqual(['뛰다'])
    useAutoReadStore.setState({ enabled: false })
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })
})

describe('reading on a confirmation (useReadAloud)', () => {
  const jobs: { text: string; lang: string; end: () => void; cancel: ReturnType<typeof vi.fn> }[] = []
  const speakText = (text: string, lang: string): SpeechJob => {
    let end: () => void = () => undefined
    const finished = new Promise<void>((resolve) => { end = () => resolve() })
    const cancel = vi.fn(end)
    jobs.push({ text, lang, end, cancel })
    return { finished, outcome: finished.then(() => 'done' as const), cancel }
  }
  beforeEach(() => {
    vi.useFakeTimers()
    jobs.length = 0
    useAutoReadStore.setState({ enabled: true })
    vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
    vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel: vi.fn(), getVoices: () => [{ lang: 'ko-KR' }] })
  })
  afterEach(() => {
    useAutoReadStore.setState({ enabled: false })
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('skips a language the device has no voice for: nothing is read, then still waits for minMs (AC-S1)', async () => {
    const { result } = renderHook(() => useReadAloud(speakText))
    const then = vi.fn()
    act(() => result.current({ text: 'harvest', lang: 'en' }, then, 700))
    expect(jobs).toHaveLength(0)
    expect(then).not.toHaveBeenCalled()
    await act(async () => {
      vi.advanceTimersByTime(700)
    })
    expect(then).toHaveBeenCalledTimes(1)
    const now = vi.fn()
    act(() => result.current({ text: 'harvest', lang: 'en' }, now))
    expect(now).toHaveBeenCalledTimes(1)
  })

  it('reads the face, then calls then once the reading has finished', async () => {
    const { result } = renderHook(() => useReadAloud(speakText))
    const then = vi.fn()
    act(() => result.current({ text: '뛰다', lang: 'ko' }, then))
    expect(jobs.map(({ text, lang }) => [text, lang])).toEqual([['뛰다', 'ko']])
    expect(then).not.toHaveBeenCalled()
    await act(async () => jobs[0]?.end())
    expect(then).toHaveBeenCalledOnce()
  })

  it('also waits for minMs: then needs both the reading and the time', async () => {
    const { result } = renderHook(() => useReadAloud(speakText))
    const then = vi.fn()
    act(() => result.current({ text: '뛰다', lang: 'ko' }, then, 700))
    act(() => vi.advanceTimersByTime(1000))
    expect(then).not.toHaveBeenCalled()
    await act(async () => jobs[0]?.end())
    expect(then).toHaveBeenCalledOnce()

    const second = vi.fn()
    act(() => result.current({ text: '걷다', lang: 'ko' }, second, 700))
    await act(async () => jobs[1]?.end())
    expect(second).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(700))
    expect(second).toHaveBeenCalledOnce()
  })

  it('with auto-read off reads nothing: then is immediate, or after minMs alone', () => {
    useAutoReadStore.setState({ enabled: false })
    const { result } = renderHook(() => useReadAloud(speakText))
    const now = vi.fn()
    const later = vi.fn()
    act(() => result.current({ text: '뛰다', lang: 'ko' }, now))
    act(() => result.current({ text: '뛰다', lang: 'ko' }, later, 700))
    expect(now).toHaveBeenCalledOnce()
    expect(later).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(700))
    expect(later).toHaveBeenCalledOnce()
    expect(jobs).toHaveLength(0)
  })

  it('a null face reads nothing and only waits', () => {
    const { result } = renderHook(() => useReadAloud(speakText))
    const then = vi.fn()
    act(() => result.current(null, then, 700))
    expect(jobs).toHaveLength(0)
    act(() => vi.advanceTimersByTime(700))
    expect(then).toHaveBeenCalledOnce()
  })

  it('leaving cancels the reading and the wait, and then is never called', async () => {
    const { result, unmount } = renderHook(() => useReadAloud(speakText))
    const then = vi.fn()
    const timed = vi.fn()
    act(() => result.current({ text: '뛰다', lang: 'ko' }, then))
    act(() => result.current(null, timed, 700))
    unmount()
    expect(jobs[0]?.cancel).toHaveBeenCalledOnce()
    await act(async () => jobs[0]?.end())
    act(() => vi.advanceTimersByTime(1000))
    expect(then).not.toHaveBeenCalled()
    expect(timed).not.toHaveBeenCalled()
  })
})

