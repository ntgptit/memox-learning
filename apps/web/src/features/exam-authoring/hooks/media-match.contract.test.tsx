import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { blankGroup, blankQuestion, type AuthoringGroup, type ExamAuthoring, type MediaRef } from '../domain/exam-authoring'
import { useAudioMatch } from './use-audio-match'
import { useImageMatch } from './use-image-match'

const group: AuthoringGroup = {
  ...blankGroup('text'),
  id: 'dialogue',
  position: 1,
  firstNumber: 5,
  audioStartMs: 65000,
  templateGroupId: 'template',
  template: {
    label: '5~6', questionCount: 2, hasPassage: false, hasPassageImage: false, hasTranscript: true, questionContent: 'image',
  },
  questions: [5, 6].map(number => ({ ...blankQuestion({ optionKind: 'text' }, 1), number, id: 'item-' + number })),
}

const authoring: ExamAuthoring = {
  exam: {
    id: 'exam', title: 'Listening', code: 'L', status: 'draft', audioMode: 'single', audioMedia: null,
    personal: false, kind: 'practice', kindLocked: false,
  },
  frame: { formatCode: 'L', formatName: 'Listening', skill: 'listening', questionCount: 2, durationSeconds: 60, maxScore: 2, points: null },
  groups: [group],
}

const audio = (name: string): MediaRef => ({ id: name, name, kind: 'audio', status: 'draft' })

describe('useAudioMatch', () => {
  it('tracks the recording and start times independently and clears changes when restored', () => {
    const { result } = renderHook(() => useAudioMatch(authoring))
    expect(result.current.startOf(group.id)).toBe('1:05')
    expect(result.current.pending).toBe(0)
    act(() => result.current.setSingleFile(audio('recording.mp3')))
    expect(result.current.pending).toBe(1)
    act(() => result.current.setStart(group.id, '1:60'))
    expect(result.current.invalidStarts).toEqual([group.id])
    act(() => result.current.setStart(group.id, '1:30'))
    expect(result.current.invalidStarts).toEqual([])
    expect(result.current.pending).toBe(2)
    act(() => {
      result.current.setStart(group.id, ' 1:05 ')
      result.current.setSingleFile(null)
    })
    expect(result.current.pending).toBe(0)
  })

  it('rematches existing files by question number when switching from group audio', () => {
    const { result } = renderHook(() => useAudioMatch(authoring))
    act(() => result.current.setMode('per_group'))
    act(() => result.current.add([audio('6.mp3'), audio('5.mp3')]))
    expect(result.current.matching).toEqual({ bySlot: { dialogue: 1 }, unmatched: [0] })
    act(() => result.current.setMode('per_question'))
    expect(result.current.matching).toEqual({ bySlot: { 'item-5': 1, 'item-6': 0 }, unmatched: [] })
    expect(result.current.pending).toBe(3)
    act(() => result.current.assign('item-6', 1))
    expect(result.current.matching).toEqual({ bySlot: { 'item-6': 1 }, unmatched: [0] })
    act(() => result.current.remove(0))
    expect(result.current.files.map(file => file.name)).toEqual(['5.mp3'])
    expect(result.current.matching).toEqual({ bySlot: { 'item-6': 0 }, unmatched: [] })
  })
})

describe('useImageMatch', () => {
  it('keeps manual assignments across batches, reindexes after removal and releases previews on close', () => {
    const image = (name: string) => ({
      ref: { id: name, name, kind: 'image', status: 'draft' } satisfies MediaRef,
      file: new File(['image'], name, { type: 'image/png' }),
    })
    const revoke = vi.fn()
    class PreviewURL extends URL {
      static override createObjectURL(file: File) { return 'blob:' + file.name }
      static override revokeObjectURL = revoke
    }
    vi.stubGlobal('URL', PreviewURL)
    try {
      const { result, unmount } = renderHook(() => useImageMatch(authoring.groups))
      act(() => result.current.add([image('cover.png'), image('6.png')]))
      expect(result.current.matching).toEqual({ bySlot: { q6: 1 }, unmatched: [0] })
      act(() => result.current.assign('q5', 0))
      act(() => result.current.add([image('5.png')]))
      expect(result.current.matching).toEqual({ bySlot: { q5: 0, q6: 1 }, unmatched: [2] })
      act(() => result.current.remove(0))
      expect(result.current.matching).toEqual({ bySlot: { q6: 0 }, unmatched: [1] })
      expect(result.current.files.map(file => file.preview)).toEqual(['blob:6.png', 'blob:5.png'])
      unmount()
      expect(revoke.mock.calls).toEqual([['blob:cover.png'], ['blob:6.png'], ['blob:5.png']])
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
