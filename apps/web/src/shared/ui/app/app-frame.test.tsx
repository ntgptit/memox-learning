import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { renderWithIntl } from '../../../../tests/render'

import { AppFrame } from './app-frame'
import { SkipLink } from './skip-link'

describe('AppFrame skip link (ACT-C-SHELL-SKIP)', () => {
  it('puts the skip link first, before the bars, pointing at the main region', () => {
    renderWithIntl(<AppFrame topBar={<header>bar</header>}>page</AppFrame>)
    const link = screen.getByRole('link', { name: 'Bỏ qua, tới nội dung chính' })
    expect(link).toHaveAttribute('href', '#main-content')
    const frame = link.parentElement
    expect(frame?.firstElementChild).toBe(link)
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
  })

  it('is hidden until focused and absent below md (owner 2026-12-02: desktop only)', () => {
    renderWithIntl(<AppFrame topBar={<header>bar</header>}>page</AppFrame>)
    expect(screen.getByRole('link', { name: 'Bỏ qua, tới nội dung chính' })).toHaveClass('not-focus:sr-only', 'max-md:hidden')
  })

  it('has no skip link in a Focus frame (no bars)', () => {
    renderWithIntl(<AppFrame>page</AppFrame>)
    expect(screen.queryByRole('link')).toBeNull()
  })
})

describe('SkipLink', () => {
  it('moves focus to the main region when activated', async () => {
    renderWithIntl(
      <>
        <SkipLink />
        <main id="main-content" tabIndex={-1}>
          page
        </main>
      </>,
    )
    await userEvent.click(screen.getByRole('link'))
    expect(screen.getByRole('main')).toHaveFocus()
  })
})
