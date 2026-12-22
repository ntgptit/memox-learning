import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Progress } from './progress'

function classesOf(markup: string, slot: string): string[] {
  const tag = new RegExp(`<[^>]*data-slot="${slot}"[^>]*>`).exec(markup)?.[0] ?? ''
  return (/class="([^"]*)"/.exec(tag)?.[1] ?? '').split(' ').filter(Boolean)
}

describe('Progress two-layer separation', () => {
  it('renders a translucent bg-rail-fill-soft secondary bar and no separator ring when primary is 0%', () => {
    const markup = renderToStaticMarkup(<Progress value={0} secondaryValue={100} size="sm" aria-label="Tiến độ" />)
    expect(classesOf(markup, 'progress-track')).toContain('overflow-hidden')
    expect(classesOf(markup, 'progress-secondary')).toEqual(expect.arrayContaining(['bg-rail-fill-soft', 'opacity-45']))
    expect(classesOf(markup, 'progress-indicator')).not.toContain('ring-2')
  })

  it('draws a 2 px rail-coloured boundary ring around the primary fill when both primary and secondary layers are visible', () => {
    const markup = renderToStaticMarkup(<Progress value={25} secondaryValue={75} size="sm" aria-label="Tiến độ" />)
    expect(classesOf(markup, 'progress-secondary')).toEqual(expect.arrayContaining(['bg-rail-fill-soft', 'opacity-45']))
    expect(classesOf(markup, 'progress-indicator')).toEqual(expect.arrayContaining(['ring-2', 'ring-rail']))
  })

  it('omits the secondary layer and boundary ring when secondaryValue does not exceed value', () => {
    const markup = renderToStaticMarkup(<Progress value={60} secondaryValue={60} size="sm" aria-label="Tiến độ" />)
    expect(markup).not.toContain('data-slot="progress-secondary"')
    expect(classesOf(markup, 'progress-indicator')).not.toContain('ring-2')
  })
})
