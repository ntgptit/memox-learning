import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Alert, AlertTitle } from './alert'

describe('Alert', () => {
  it('names its variant, default when none is given', () => {
    render(
      <>
        <Alert><AlertTitle>Ngoại tuyến</AlertTitle></Alert>
        <Alert variant="destructive"><AlertTitle>Không tải được</AlertTitle></Alert>
      </>,
    )
    const [notice, error] = screen.getAllByRole('alert')
    expect(notice).toHaveAttribute('data-variant', 'default')
    expect(error).toHaveAttribute('data-variant', 'destructive')
  })
})
