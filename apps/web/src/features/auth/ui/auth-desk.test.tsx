import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { AuthDesk } from './auth-desk'

describe('AuthDesk (S01, ST-S-AUTH-LAYOUT-FRAME)', () => {
  it('draws the exam sheet blank: grey lines in place of a question, no sitting, number or answers invented (defect 2026-12-10-exam-sheet-invented-question)', () => {
    const { container } = renderWithIntl(<AuthDesk />)
    const sheet = container.querySelector('[data-slot="exam-paper"]')
    expect(sheet).not.toBeNull()
    expect(sheet?.querySelectorAll('[data-blank-line]').length).toBeGreaterThanOrEqual(5)
    expect(sheet?.querySelector('[data-chosen]')).toBeNull()
    expect(sheet?.querySelector('[lang="ko"]')).toBeNull()
    expect(sheet?.textContent).toBe('TOPIK INghe · Đọc1234')
  })
})
