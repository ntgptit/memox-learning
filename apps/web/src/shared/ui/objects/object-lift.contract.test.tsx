import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { ClassTicket } from './class-ticket'
import { DeckCover } from './deck-cover'
import { ExamPaper } from './exam-paper'
import { StoryBook } from './story-book'
import { StudyCard, StudyCardWord } from './study-card'

const OBJECTS = [
  { name: 'StudyCard', slot: 'study-card-face', shadow: 'lift:shadow-object-lift', node: <StudyCard><StudyCardWord lang="ko">국수</StudyCardWord></StudyCard> },
  { name: 'StudyCard laptop', slot: 'study-card-face', shadow: 'lift:shadow-object-lift', node: <StudyCard size="laptop"><StudyCardWord lang="ko">국수</StudyCardWord></StudyCard> },
  { name: 'StudyCard compact', slot: 'study-card-face', shadow: 'lift:shadow-object-lift', node: <StudyCard size="compact"><StudyCardWord lang="ko">국수</StudyCardWord></StudyCard> },
  { name: 'DeckCover', slot: 'deck-cover', shadow: 'lift:deck-stack-lifted', node: <DeckCover pair="KO → VI" illustration={{ seed: 'deck-1' }} /> },
  { name: 'DeckCover folder', slot: 'deck-cover', shadow: 'lift:deck-stack-lifted', node: <DeckCover kind="folder" pair="KO → VI" illustration={{ seed: 'deck-2' }} /> },
  { name: 'DeckCover curated', slot: 'deck-cover', shadow: 'lift:deck-stack-lifted', node: <DeckCover kind="curated" pair="KO → VI" illustration={{ seed: 'deck-3' }} /> },
  { name: 'StoryBook paperback', slot: 'story-book', shadow: 'lift:shadow-book-lift', node: <StoryBook binding="paperback" title="노란 우산" titleLang="ko" level="Sơ cấp 1" /> },
  { name: 'StoryBook slipcase', slot: 'story-book', shadow: 'lift:shadow-book-lift', node: <StoryBook binding="slipcase" title="노란 우산" titleLang="ko" level="Sơ cấp 1" /> },
  { name: 'StoryBook ebook', slot: 'story-book', shadow: 'lift:shadow-book-lift', node: <StoryBook kind="book" title="한국어 교재" titleLang="ko" level="Cao cấp" /> },
  { name: 'ExamPaper', slot: 'exam-paper', shadow: 'lift:shadow-sheet-lift', node: <ExamPaper lang="ko" label="TOPIK" /> },
  { name: 'ExamPaper xs', slot: 'exam-paper', shadow: 'lift:shadow-sheet-lift', node: <ExamPaper size="xs" lang="ko" label="TOPIK" /> },
  { name: 'ClassTicket', slot: 'class-ticket', shadow: 'lift:ticket-shadow-lifted', node: <ClassTicket code="2A" name="Lớp" meta="Cô Lan" /> },
] as const

const MOVES = /(?:^|:)-?(?:translate|rotate)-/

describe('the lift of the pillar objects', () => {
  it.each(OBJECTS)('$name deepens its shadow when the link around it is hovered, and moves only when motion is welcome', ({ slot, shadow, node }) => {
    const { container } = renderWithIntl(node)
    const root = container.querySelector(`[data-slot="${slot}"]`)
    const lifting = root?.matches(`[class*="${shadow}"]`) ? root : root?.querySelector(`[class*="${shadow}"]`)
    expect(lifting).not.toBeNull()
    const classes = [...(lifting?.classList ?? [])]
    expect(classes).toContain(shadow)
    expect(classes).toContain('motion-safe:lift:-translate-y-1')
    expect(classes).toContain('motion-reduce:transition-none')
    const moves = classes.filter((name) => (name.includes('lift:') || name.includes('press:')) && MOVES.test(name.split(':').at(-1) ?? ''))
    expect(moves.length).toBeGreaterThan(0)
    for (const name of moves) expect(name.startsWith('motion-safe:')).toBe(true)
  })

  it('keeps the small story cover at the head of a row still', () => {
    const { container } = renderWithIntl(<StoryBook title="노란 우산" titleLang="ko" level="Sơ cấp 1" size="s" />)
    expect(container.querySelector('[data-slot="story-book"]')?.className).not.toMatch(/lift:/)
  })

  it('keeps the transparent notches of the class ticket while it lifts', () => {
    const { container } = renderWithIntl(<ClassTicket code="2A" name="Lớp" meta="Cô Lan" />)
    expect(container.querySelector('[data-object]')).toHaveClass('ticket-notches', 'scheme-paper')
    expect(container.querySelector('[data-slot="class-ticket"]')).toHaveClass('ticket-shadow', 'lift:ticket-shadow-lifted')
  })
})

describe('the paper objects at the largest text size', () => {
  it('lets the study card grow past its height instead of cutting its lines, and keeps the fixed height at the other sizes', () => {
    const { container } = renderWithIntl(
      <StudyCard size="small">
        <StudyCardWord lang="ko">국수</StudyCardWord>
      </StudyCard>,
    )
    const face = container.querySelector('[data-slot="study-card-face"]')
    expect(face?.parentElement).toHaveClass('h-44', 'large-type:h-auto', 'large-type:min-h-44')
    expect(face).toHaveClass('absolute', 'large-type:relative', 'large-type:flex-1')
  })

  it('lets the exam sheet grow past its height and drops the faded next question', () => {
    const { container } = renderWithIntl(<ExamPaper size="md" lang="ko" label="TOPIK" next={{ number: '2', text: '다음' }} />)
    const sheet = container.querySelector('[data-slot="exam-paper"] [lang="ko"]')
    expect(sheet?.parentElement).toHaveClass('md:h-75', 'large-type:md:h-auto', 'large-type:md:min-h-75')
    expect(sheet).toHaveClass('absolute', 'large-type:relative', 'large-type:flex-1')
    expect(container.querySelector('.opacity-45')).toHaveClass('md:block', 'large-type:md:hidden')
  })
})
