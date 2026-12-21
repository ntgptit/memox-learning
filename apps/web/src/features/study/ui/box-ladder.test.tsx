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
})
