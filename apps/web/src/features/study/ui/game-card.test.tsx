import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { GameCard, GameCardMeaning, GameCardWord } from './game-card'

const WORD = { text: '사과', lang: 'ko', languageLabel: 'Tiếng Hàn', dir: 'ltr', transcription: 'sagwa' } as const
const MEANING = { text: 'quả táo', lang: 'vi', languageLabel: 'Tiếng Việt', dir: 'ltr' } as const

describe('GameCard centres its text (defect 2026-12-26-game-card-word-not-centred)', () => {
  it.each(['session', 'game'] as const)('keeps the word, the reading and the meaning on the middle axis of the card (size %s)', (size) => {
    const { container } = renderWithIntl(
      <GameCard deckName="Món ăn" size={size}>
        <GameCardWord face={WORD} />
        <GameCardMeaning face={MEANING} />
      </GameCard>,
    )
    expect(container.querySelector('[data-slot="game-card-body"]')).toHaveClass('text-center')
    expect(screen.getByText('사과')).toHaveClass('text-center', 'mt-auto')
    expect(screen.getByText('sagwa')).toHaveClass('text-center')
    expect(screen.getByText('quả táo').parentElement).toHaveClass('last:mb-auto')
  })

  it('keeps the card on the same axis as the buttons under it: equal room left and right for the cards behind', () => {
    const { container } = renderWithIntl(
      <GameCard deckName={null}>
        <GameCardWord face={WORD} />
      </GameCard>,
    )
    const card = container.querySelector('[data-slot="study-card"]')!
    expect(card).toHaveClass('px-7', 'md:px-9.5')
    expect(card.className).not.toMatch(/(^|[\s:])p[lr]-/)
  })
})
