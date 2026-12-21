import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { AppLoading } from './app-loading'

describe('AppLoading', () => {
  it('is the page on its own: one main landmark holding a loading status in words', () => {
    renderWithIntl(<AppLoading />)
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải…')
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})
