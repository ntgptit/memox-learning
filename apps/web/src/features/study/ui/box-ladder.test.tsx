import { afterEach, describe, expect, it, vi } from 'vitest'

const reducedMotion = vi.hoisted(() => ({ current: false }))
const motionSpanProps = vi.hoisted(() => [] as Record<string, unknown>[])

vi.mock('motion/react', () => ({
  useReducedMotion: () => reducedMotion.current,
  motion: {
    span: ({ layoutId, transition, ...rest }: Record<string, unknown>) => {
      motionSpanProps.push({ layoutId, transition })
      return <span data-motion="chip" {...rest} />
    },
  },
}))

import { renderWithIntl } from '../../../../tests/render'
import { BoxLadder } from './box-ladder'

describe('BoxLadder', () => {
  afterEach(() => {
    reducedMotion.current = false
    motionSpanProps.length = 0
  })

  it('renders plain settled chips without layoutId or spring transitions under reduced motion', () => {
    reducedMotion.current = true
    const { container } = renderWithIntl(
      <BoxLadder
        moves={[
          { id: 'c1', from: 1, to: 2 },
          { id: 'c2', from: 7, to: 100 },
        ]}
      />,
    )
    expect(motionSpanProps).toHaveLength(0)
    expect(container.querySelector('[data-motion="chip"]')).toBeNull()
    expect(container.querySelector('[data-box="1"] .bg-primary')).toBeNull()
    expect(container.querySelector('[data-box="2"] .bg-primary')).not.toBeNull()
    expect(container.querySelector('[data-box="100"] .bg-success')).not.toBeNull()
  })

  it('uses layoutId spring chips when motion is allowed', () => {
    reducedMotion.current = false
    const { container } = renderWithIntl(<BoxLadder moves={[{ id: 'c1', from: 1, to: 2 }]} />)
    expect(motionSpanProps).toHaveLength(1)
    expect(motionSpanProps[0]?.layoutId).toEqual(expect.stringContaining('-c1'))
    expect(container.querySelector('[data-motion="chip"]')).not.toBeNull()
  })

  const stack = (count: number, from: number, to: number) => Array.from({ length: count }, (_, index) => ({ id: `s${from}-${to}-${index}`, from, to }))
  const trackOf = (moves: ReturnType<typeof stack>) => {
    const { container, unmount } = renderWithIntl(<BoxLadder moves={moves} />)
    const tracks = [...container.querySelectorAll('[data-box] > div')].map((track) => track.className.match(/\bh-\d+\b/)?.[0])
    unmount()
    expect(new Set(tracks).size).toBe(1)
    return tracks[0]
  }

  it.each([
    ['a few cards low on the ladder need no more than the top step', stack(3, 1, 2), 'h-20'],
    ['a full stack on the lowest box', stack(20, 0, 1), 'h-24'],
    ['a full stack on the top step', stack(20, 7, 100), 'h-36'],
    ['a tall stack at the start keeps its room, so nothing jumps when the cards land', stack(6, 7, 1), 'h-32'],
  ])('is as tall as its tallest stack: %s', (_name, moves, height) => {
    expect(trackOf(moves)).toBe(height)
  })

  it('keeps the row of counts only when a stack is taller than the chips it shows', () => {
    reducedMotion.current = true
    const few = renderWithIntl(<BoxLadder moves={stack(6, 1, 2)} />)
    expect(few.container.querySelectorAll('[data-count]')).toHaveLength(0)
    few.unmount()
    const many = renderWithIntl(<BoxLadder moves={stack(7, 1, 2)} />)
    expect(many.container.querySelectorAll('[data-count]')).toHaveLength(8)
    expect(many.container.querySelector('[data-box="2"] [data-count]')).toHaveTextContent('7')
  })
})
