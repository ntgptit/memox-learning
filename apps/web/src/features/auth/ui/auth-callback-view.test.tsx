import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { AuthCallbackView } from './auth-callback-view'

describe('AuthCallbackView (ST-S-AUTH-CALLBACK-WORKING)', () => {
  it('is only the page landmark and an announced status line', () => {
    renderWithIntl(<AuthCallbackView />)
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Đang xác nhận liên kết…')
    expect(screen.queryByRole('button')).toBeNull()
  })
})
