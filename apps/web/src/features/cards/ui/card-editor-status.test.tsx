import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import { assertScreenContracts } from '../../../../tests/ui-contracts'

import { CardEditorStatus } from './card-editor-status'

describe('CardEditorStatus', () => {
  it('announces loading as busy while the skeleton shows (ST-C-CARD-NEW-LOADING, defect 2026-12-10-session-loading-without-aria-busy)', async () => {
    const { container } = await renderWithRouter(<CardEditorStatus status="loading" deckId="d1" />)
    expect(await screen.findByRole('status', { name: 'Đang tải…' })).toHaveAttribute('aria-busy', 'true')
    assertScreenContracts(container)
  })
})
