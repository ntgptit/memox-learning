import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { AdminStoryInfoForm, type AdminStoryInfoFormProps } from './admin-story-info-form'

const LONG = 'Giao tiếp nơi công sở và họp hành với đối tác nước ngoài'
const tag = (id: string, name: string) => ({ id, kind: 'topic' as const, slug: id, name, sortOrder: 0, archived: false })

const props = (over: Partial<AdminStoryInfoFormProps> = {}): AdminStoryInfoFormProps => ({
  draft: { id: 's1', title: 'Tấm vé', description: '', coverAssetId: null, textLanguageId: 1, translationLanguageIds: [], levelTagId: null, isLearnable: false, isCompleted: false, tagIds: [] },
  onChange: vi.fn(),
  options: { languages: [{ id: 1, name: 'Tiếng Hàn' }], levels: [], tags: [tag('t1', LONG), tag('t2', 'Du lịch')] },
  coverUrl: undefined,
  cover: { uploading: false, sent: 0, failure: null, onFile: vi.fn() },
  busy: false,
  illustrationKey: null,
  onIllustrationChange: vi.fn(),
  titleMissing: false,
  translationMissing: false,
  onSave: vi.fn(),
  ...over,
})

describe('AdminStoryInfoForm tags', () => {
  it('ticks a tag when its name is clicked, and names the box by it', () => {
    const onChange = vi.fn()
    renderWithIntl(<AdminStoryInfoForm {...props({ onChange })} />)
    expect(screen.getByRole('checkbox', { name: LONG })).toBeInTheDocument()
    fireEvent.click(screen.getByText(LONG))
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ tagIds: ['t1'] }))
  })

  it('puts each name in the content column of its row, so the row aligns to the top and the box sits on the first line', () => {
    renderWithIntl(<AdminStoryInfoForm {...props()} />)
    for (const name of [LONG, 'Du lịch']) {
      const label = screen.getByText(name)
      expect(label.closest('[data-slot="field-label"]')).not.toBeNull()
      const content = label.closest('[data-slot="field-content"]')
      expect(content?.parentElement).toHaveAttribute('data-orientation', 'horizontal')
    }
  })
})
