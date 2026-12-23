import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'

import { TeachAreaTabs } from './teach-area-tabs'

describe('TeachAreaTabs (owner 2026-12-23: pill switches are 44 px high as a whole)', () => {
  it('is 44 px high as a whole, like TabsList, and each link fills it', async () => {
    await renderWithRouter(<TeachAreaTabs current="classes" />)
    const nav = await screen.findByRole('navigation', { name: 'Giảng dạy' })
    expect(nav).toHaveClass('h-11')
    for (const link of within(nav).getAllByRole('link')) {
      expect(link).toHaveClass('h-full')
      expect(link).not.toHaveClass('h-11')
    }
  })

  it('keeps a 44 px touch area on each link though the pill is 36 px', async () => {
    await renderWithRouter(<TeachAreaTabs current="classes" />)
    for (const link of within(await screen.findByRole('navigation', { name: 'Giảng dạy' })).getAllByRole('link')) {
      expect(link).toHaveClass('relative', 'before:absolute', 'before:-inset-y-1', 'before:inset-x-0')
    }
  })

  it('sits on the sunken grey ground of the other pill switches, without a frame', async () => {
    await renderWithRouter(<TeachAreaTabs current="classes" />)
    const nav = await screen.findByRole('navigation', { name: 'Giảng dạy' })
    expect(nav).toHaveClass('bg-chip', 'inset-shadow-groove')
    expect(nav).not.toHaveClass('border', 'bg-card')
  })

  it('marks the current area', async () => {
    await renderWithRouter(<TeachAreaTabs current="exams" />)
    const nav = await screen.findByRole('navigation', { name: 'Giảng dạy' })
    const [classes, exams] = within(nav).getAllByRole('link')
    expect(exams).toHaveAttribute('aria-current', 'page')
    expect(classes).not.toHaveAttribute('aria-current')
  })
})
