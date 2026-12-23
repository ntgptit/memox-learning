// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { IntlProvider } from 'react-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MESSAGES } from '@/l10n/messages'
import { resetToasts, useToasts } from '@/shared/hooks/use-toast'
import type { AudioBackgroundPolicy } from '@/shared/lib/audio-background'

import type { EbookAudioTrack } from '../domain/ebook-models'

import { useEbookAudio, type AudioElementLike } from './use-ebook-audio'

function IntlWrapper({ children }: { children: ReactNode }) {
  return createElement(IntlProvider, { locale: 'vi', messages: MESSAGES.vi }, children)
}

function createFakeAudio(initialReadyState = 1): AudioElementLike & {
  playSpy: ReturnType<typeof vi.fn>
  pauseSpy: ReturnType<typeof vi.fn>
  emit: (event: string) => void
  setReadyState: (state: number) => void
} {
  const listeners = new Map<string, Set<() => void>>()
  const playSpy = vi.fn(() => Promise.resolve())
  const pauseSpy = vi.fn()
  const audio = {
    src: '',
    currentTime: 0,
    readyState: initialReadyState,
    play: playSpy,
    pause: pauseSpy,
    playSpy,
    pauseSpy,
    addEventListener(event: string, handler: () => void) {
      const set = listeners.get(event) ?? new Set()
      set.add(handler)
      listeners.set(event, set)
    },
    removeEventListener(event: string, handler: () => void) {
      listeners.get(event)?.delete(handler)
    },
    emit(event: string) {
      for (const handler of [...(listeners.get(event) ?? [])]) handler()
    },
    setReadyState(state: number) {
      audio.readyState = state
    },
  }
  return audio
}

const TRACKS: EbookAudioTrack[] = [
  {
    id: 't1',
    ebookId: 'eb1',
    chapterId: 'ch1',
    trackKey: 'track-pending',
    label: 'Pending track',
    mediaAssetId: null,
    durationMs: null,
    status: 'pending',
  },
  {
    id: 't2',
    ebookId: 'eb1',
    chapterId: 'ch1',
    trackKey: 'track-ready',
    label: 'Ready track',
    mediaAssetId: 'asset-ready-1',
    durationMs: 12000,
    status: 'ready',
  },
  {
    id: 't3',
    ebookId: 'eb1',
    chapterId: 'ch1',
    trackKey: 'track-ready-2',
    label: 'Ready track 2',
    mediaAssetId: 'asset-ready-2',
    durationMs: 9000,
    status: 'ready',
  },
]

afterEach(() => {
  resetToasts()
})

describe('useEbookAudio', () => {
  it('treats a picture as available while its URL is loading, and as missing only once the fetch came back without it', async () => {
    let settle: (urls: Record<string, string>) => void = () => undefined
    const fetchUrls = vi.fn(() => new Promise<Record<string, string>>((resolve) => { settle = resolve }))
    const mediaAssetIds = ['picture-ok', 'picture-missing']
    const { result } = renderHook(() => useEbookAudio({ tracks: [], mediaAssetIds, fetchUrls }), { wrapper: IntlWrapper })

    expect([...result.current.availableMediaAssetIds].sort()).toEqual(['picture-missing', 'picture-ok'])

    await act(async () => settle({ 'picture-ok': 'https://r2.test/ok.webp' }))
    expect([...result.current.availableMediaAssetIds]).toEqual(['picture-ok'])
  })

  it('reports pictures as missing when the URL fetch fails', async () => {
    const fetchUrls = vi.fn(() => Promise.reject(new Error('offline')))
    const mediaAssetIds = ['picture-ok']
    const { result } = renderHook(() => useEbookAudio({ tracks: [], mediaAssetIds, fetchUrls }), { wrapper: IntlWrapper })

    await act(async () => undefined)
    expect(result.current.availableMediaAssetIds.size).toBe(0)
  })

  it('fires coming-soon info toast and does not call audio.play() for pending tracks', async () => {
    const fakeAudio = createFakeAudio()
    const fetchUrls = vi.fn(async () => ({ 'asset-ready-1': 'https://r2.test/ready.mp3' }))

    const { result } = renderHook(
      () => {
        const audio = useEbookAudio({
          tracks: TRACKS,
          mediaAssetIds: [],
          createAudio: () => fakeAudio,
          fetchUrls,
        })
        const toasts = useToasts()
        return { audio, toasts }
      },
      { wrapper: IntlWrapper },
    )

    expect(result.current.audio.availableTrackKeys.has('track-pending')).toBe(false)
    expect(result.current.audio.availableTrackKeys.has('track-ready')).toBe(true)
    expect(result.current.audio.resolveAudioTrackUrl('track-pending')).toBeNull()

    await act(async () => {
      await result.current.audio.playCue({ cueId: 'cue-1', trackKey: 'track-pending', startMs: 0, endMs: 1500 })
    })

    expect(fakeAudio.playSpy).not.toHaveBeenCalled()
    expect(result.current.toasts.some((toast) => toast.type === 'info' && toast.title === 'Âm thanh phần này đang được bổ sung.')).toBe(true)
  })

  it('resolves signed R2 URL, plays from startMs, and stops at endMs for attached tracks', async () => {
    const fakeAudio = createFakeAudio()
    const fetchUrls = vi.fn(async (ids: readonly string[]) => {
      const out: Record<string, string> = {}
      for (const id of ids) out[id] = `https://r2.test/${id}.mp3`
      return out
    })

    const { result } = renderHook(
      () =>
        useEbookAudio({
          tracks: TRACKS,
          mediaAssetIds: ['img-1'],
          createAudio: () => fakeAudio,
          fetchUrls,
        }),
      { wrapper: IntlWrapper },
    )

    await act(async () => {
      await result.current.playCue({ cueId: 'cue-2', trackKey: 'track-ready', startMs: 2500, endMs: 4000 })
    })

    expect(fetchUrls).toHaveBeenCalled()
    expect(fakeAudio.src).toBe('https://r2.test/asset-ready-1.mp3')
    expect(fakeAudio.currentTime).toBe(2.5)
    expect(fakeAudio.playSpy).toHaveBeenCalledTimes(1)
    expect(result.current.audioState).toEqual({ activeCueId: 'cue-2', status: 'playing' })

    act(() => {
      fakeAudio.currentTime = 4.1
      fakeAudio.emit('timeupdate')
    })

    expect(fakeAudio.pauseSpy).toHaveBeenCalled()
    expect(result.current.audioState).toEqual({ activeCueId: null, status: 'idle' })
  })

  it('waits for loadedmetadata before seeking to non-zero startMs on a newly assigned source', async () => {
    const fakeAudio = createFakeAudio(0)
    const fetchUrls = vi.fn(async (ids: readonly string[]) => {
      const out: Record<string, string> = {}
      for (const id of ids) out[id] = `https://r2.test/${id}.mp3`
      return out
    })

    const { result } = renderHook(
      () =>
        useEbookAudio({
          tracks: TRACKS,
          mediaAssetIds: [],
          createAudio: () => fakeAudio,
          fetchUrls,
        }),
      { wrapper: IntlWrapper },
    )

    let playPromise: Promise<void> | undefined
    await act(async () => {
      playPromise = result.current.playCue({ cueId: 'cue-seek', trackKey: 'track-ready', startMs: 3200, endMs: 5000 })
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(fakeAudio.src).toBe('https://r2.test/asset-ready-1.mp3')
    expect(fakeAudio.playSpy).not.toHaveBeenCalled()
    expect(fakeAudio.currentTime).toBe(0)

    await act(async () => {
      fakeAudio.setReadyState(1)
      fakeAudio.emit('loadedmetadata')
      await playPromise
    })

    expect(fakeAudio.currentTime).toBe(3.2)
    expect(fakeAudio.playSpy).toHaveBeenCalledTimes(1)
    expect(result.current.audioState).toEqual({ activeCueId: 'cue-seek', status: 'playing' })
  })

  it('ignores superseded in-flight playCue responses so older requests never clobber newer playback', async () => {
    const fakeAudio = createFakeAudio(1)
    let resolveFirst: ((urls: Record<string, string>) => void) | null = null
    const fetchUrls = vi.fn((ids: readonly string[]) => {
      if (ids.length === 1 && ids[0] === 'asset-ready-1') {
        return new Promise<Record<string, string>>((resolve) => {
          resolveFirst = resolve
        })
      }
      if (ids.length === 1 && ids[0] === 'asset-ready-2') {
        return Promise.resolve({ 'asset-ready-2': 'https://r2.test/second.mp3' })
      }
      return Promise.resolve({})
    })

    const { result } = renderHook(
      () =>
        useEbookAudio({
          tracks: TRACKS,
          mediaAssetIds: [],
          createAudio: () => fakeAudio,
          fetchUrls,
        }),
      { wrapper: IntlWrapper },
    )

    let firstPromise: Promise<void> | undefined
    await act(async () => {
      firstPromise = result.current.playCue({ cueId: 'cue-first', trackKey: 'track-ready', startMs: 0, endMs: 2000 })
      await Promise.resolve()
    })

    await act(async () => {
      await result.current.playCue({ cueId: 'cue-second', trackKey: 'track-ready-2', startMs: 500, endMs: 2500 })
    })

    expect(fakeAudio.src).toBe('https://r2.test/second.mp3')
    expect(result.current.audioState).toEqual({ activeCueId: 'cue-second', status: 'playing' })

    await act(async () => {
      resolveFirst?.({ 'asset-ready-1': 'https://r2.test/first.mp3' })
      await firstPromise
    })

    expect(fakeAudio.src).toBe('https://r2.test/second.mp3')
    expect(fakeAudio.playSpy).toHaveBeenCalledTimes(1)
    expect(result.current.audioState).toEqual({ activeCueId: 'cue-second', status: 'playing' })
  })
})

describe('useEbookAudio when the app is hidden', () => {
  const setVisibility = (state: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  const renderReader = (backgroundPolicy?: AudioBackgroundPolicy) => {
    const audio = createFakeAudio()
    const createAudio = () => audio
    const fetchUrls = async () => ({ 'asset-ready-1': 'https://r2.test/ready.mp3' })
    const { result } = renderHook(() => useEbookAudio({ tracks: TRACKS, mediaAssetIds: [], createAudio, fetchUrls, backgroundPolicy }), { wrapper: IntlWrapper })
    const play = () => act(() => result.current.playCue({ cueId: 'cue-1', trackKey: 'track-ready' }))
    return { audio, result, play }
  }

  afterEach(() => {
    Reflect.deleteProperty(document, 'visibilityState')
  })

  it('keeps playing by default', async () => {
    const { audio, result, play } = renderReader()
    await play()
    act(() => setVisibility('hidden'))
    expect(audio.pauseSpy).not.toHaveBeenCalled()
    expect(result.current.audioState.status).toBe('playing')
  })

  it('stops and refuses a hidden start once the policy is overridden', async () => {
    const { audio, result, play } = renderReader('pause-and-hold')
    await play()
    act(() => setVisibility('hidden'))
    expect(audio.pauseSpy).toHaveBeenCalled()
    expect(result.current.audioState.status).toBe('idle')
    audio.playSpy.mockClear()
    await play()
    expect(audio.playSpy).not.toHaveBeenCalled()
    expect(result.current.audioState.status).toBe('idle')
  })
})
