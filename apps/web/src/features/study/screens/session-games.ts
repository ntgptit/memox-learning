import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { useAutoRead, useReadAloud } from '@/shared/hooks/use-auto-read'
import { speak, stopSpeech, type Speak } from '@/shared/lib/speech'

import { fillWrongParts, isFillAnswerCorrect, type FillMatchOptions } from '../domain/fill-answer'
import type { GameOptions } from '../domain/game-options'
import { buildGuessOptions, refreshGuessOptions, type GuessOption } from '../domain/guess-options'
import type { SessionCard } from '../domain/session-card'

export const RIGHT_MIN_MS = 700
export const SPEAKING_MIN_MS = 600

export function useReviewPageReading(card: SessionCard | null, speakText: Speak = speak): void {
  useAutoRead(card?.front.text ?? '', card?.front.lang ?? '', speakText)
}

function useSpeechTrack() {
  const [speaking, setSpeaking] = useState(false)
  const turn = useRef(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  const track = useCallback<Speak>((text, lang) => {
    const job = speak(text, lang)
    const mine = turn.current + 1
    turn.current = mine
    setSpeaking(true)
    const least = new Promise<void>((resolve) => {
      window.setTimeout(resolve, SPEAKING_MIN_MS)
    })
    void Promise.all([job.finished, least]).then(() => {
      if (alive.current && turn.current === mine) setSpeaking(false)
    })
    return job
  }, [])
  return { speaking, track }
}

export function useGameSpeech() {
  const { speaking, track } = useSpeechTrack()
  const readThen = useReadAloud(track)
  const speakWord = useCallback((card: SessionCard) => {
    track(card.front.text, card.front.lang)
  }, [track])
  const goTurn = useRef(0)
  const readAndGo = useCallback(
    (card: SessionCard, done: () => void) => {
      goTurn.current += 1
      const mine = goTurn.current
      readThen({ text: card.front.text, lang: card.front.lang }, () => goTurn.current === mine && done(), RIGHT_MIN_MS)
    },
    [readThen],
  )
  const dropReading = useCallback(() => {
    goTurn.current += 1
    stopSpeech()
  }, [])
  const readShown = useCallback((card: SessionCard) => readThen({ text: card.front.text, lang: card.front.lang }), [readThen])
  return { speakWord, readAndGo, dropReading, readShown, speaking, track }
}

export function useGuessOptions(cards: ReadonlyMap<string, SessionCard>, extras: readonly GuessOption[]) {
  const drawn = useRef(new Map<string, GuessOption[]>())
  const pool = useMemo(() => [...cards.values()].map((card) => ({ cardId: card.cardId, text: card.back.text })), [cards])
  return useCallback(
    (key: string, card: SessionCard): GuessOption[] => {
      const target = { cardId: card.cardId, text: card.back.text }
      const question = `${key}:${card.cardId}`
      const known = drawn.current.get(question)
      if (known !== undefined) return refreshGuessOptions(known, target, pool)
      const options = buildGuessOptions(target, pool, Math.random, extras)
      drawn.current.set(question, options)
      return options
    },
    [pool, extras],
  )
}

export function fillChecks(card: SessionCard, options: GameOptions) {
  const match: FillMatchOptions = { ...options.fillMatchOptions, lang: card.front.lang }
  return {
    check: (typed: string) => isFillAnswerCorrect(typed, card.front.text, match),
    wrongParts: (typed: string) => fillWrongParts(typed, card.front.text, match),
  }
}
