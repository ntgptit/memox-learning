import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { CuratedDeckFormDialog } from './curated-deck-form-dialog'

const LONG = 'Giao tiếp nơi công sở và họp hành với đối tác nước ngoài'
const tag = (id: string, name: string) => ({ id, kind: 'topic' as const, slug: id, name, sortOrder: 0, archived: false })
const initial = { id: null, firstLanguageId: 1, secondLanguageId: 2, firstName: '공항에서', secondName: 'Ở sân bay', description: '', sourceId: 'src1', tagIds: [], parentId: null }

const draw = (onSubmit = vi.fn()) =>
  renderWithIntl(
    <CuratedDeckFormDialog
      initial={initial}
      languages={[{ id: 1, name: 'Tiếng Hàn' }, { id: 2, name: 'Tiếng Việt' }]}
      sources={[{ id: 'src1', name: 'MemoX', author: null, url: null, license: 'self_authored', licenseNote: null, archived: false }]}
      tags={[tag('t1', LONG), tag('t2', 'Du lịch')]}
      pending={false}
      onSubmit={onSubmit}
      onClose={vi.fn()}
    />,
  )

describe('CuratedDeckFormDialog tags', () => {
  it('ticks a tag when its name is clicked, names the box by it, and saves it', () => {
    const onSubmit = vi.fn()
    draw(onSubmit)
    const box = screen.getByRole('checkbox', { name: LONG })
    fireEvent.click(screen.getByText(LONG))
    expect(box).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Lưu' }))
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ tagIds: ['t1'] }))
  })

  it('puts each name in the content column of its row, so the row aligns to the top and the box sits on the first line', () => {
    draw()
    for (const name of [LONG, 'Du lịch']) {
      const label = screen.getByText(name)
      expect(label.closest('[data-slot="field-label"]')).not.toBeNull()
      expect(label.closest('[data-slot="field-content"]')?.parentElement).toHaveAttribute('data-orientation', 'horizontal')
    }
  })
})
