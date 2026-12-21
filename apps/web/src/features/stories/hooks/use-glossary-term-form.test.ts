// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import type { EditorTerm } from '../domain/story-glossary'
import { useGlossaryTermForm } from './use-glossary-term-form'

const LANGUAGES = [{ id: 900, code: 'vi', name: 'Tiếng Việt' }, { id: 901, code: 'en', name: 'English' }]
const TEXT = 'The cat saw the dog and the bird.'
const existing: EditorTerm = { id: 'e', start: 16, length: 3, meanings: { 900: 'chó' }, transcription: '', partOfSpeechId: null, lemma: '', note: '', needsReview: false }

describe('useGlossaryTermForm (STY-60)', () => {
  it('finds the typed word, lets the admin pick an occurrence and refuses a range another word holds', () => {
    const onSubmit = vi.fn()
    const { result } = renderHook(() => useGlossaryTermForm({ languages: LANGUAGES, text: TEXT, terms: [existing], editing: null, onSubmit }))
    act(() => result.current.setWord('fish'))
    expect(result.current.problem).toBe('not_found')
    act(() => result.current.setWord('the'))
    expect(result.current.occurrences).toHaveLength(2)
    act(() => result.current.setWord('dog'))
    expect(result.current.problem).toBe('overlap')
    act(() => {
      result.current.setWord('the')
      result.current.setOccurrence(1)
      result.current.setMeaning(901, '   ')
    })
    expect(result.current.canSubmit).toBe(false)
    act(() => result.current.setMeaning(900, '  cái  '))
    expect(result.current.canSubmit).toBe(true)
    act(() => void result.current.submit())
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ start: 24, length: 3, meanings: { 900: 'cái' }, needsReview: false }))
  })

  it('edits a word in place and confirms it when it waited for review (STY-61)', () => {
    const onSubmit = vi.fn()
    const editing = { ...existing, needsReview: true }
    const { result } = renderHook(() => useGlossaryTermForm({ languages: LANGUAGES, text: TEXT, terms: [editing], editing, onSubmit }))
    expect(result.current.word).toBe('dog')
    expect(result.current.problem).toBeNull()
    act(() => void result.current.submit())
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ id: 'e', start: 16, needsReview: false }))
  })

  it('takes the meaning of a linked deck card into its language, with its front as the lemma when it differs (STY-60, STY-82)', () => {
    const { result } = renderHook(() => useGlossaryTermForm({ languages: LANGUAGES, text: TEXT, terms: [], editing: null, onSubmit: vi.fn() }))
    act(() => result.current.setWord('bird'))
    act(() => result.current.takeCard({ front: 'birds', meaning: 'chim', transcription: 'bɜːd', partOfSpeechId: 3, languageId: 900 }))
    expect(result.current).toMatchObject({ meanings: { 900: 'chim' }, transcription: 'bɜːd', partOfSpeechId: 3, lemma: 'birds', canSubmit: true })
    act(() => result.current.takeCard({ front: 'bird', meaning: 'bird', transcription: null, partOfSpeechId: null, languageId: 901 }))
    expect(result.current).toMatchObject({ meanings: { 900: 'chim', 901: 'bird' }, transcription: '', partOfSpeechId: null, lemma: '' })
  })
})
