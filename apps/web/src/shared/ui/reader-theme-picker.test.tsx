// @vitest-environment jsdom
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { renderWithIntl } from '../../../tests/render'

import { ReaderThemePicker } from './reader-theme-picker'

describe('ReaderThemePicker', () => {
  it('marks the palette in use, shows each one in its own colours and scheme, and reports a choice', async () => {
    const onThemeChange = vi.fn()
    renderWithIntl(<ReaderThemePicker theme="night" onThemeChange={onThemeChange} />)
    const options = screen.getAllByRole('radio')
    expect(options.map((option) => option.dataset.readerTheme)).toEqual(['paper', 'sepia', 'sage', 'night', 'amoled'])
    expect(options.filter((option) => option.getAttribute('aria-checked') === 'true')).toEqual([screen.getByRole('radio', { name: 'Tối dịu' })])
    expect(screen.getByRole('radio', { name: 'Tối dịu' })).toHaveClass('dark')
    expect(screen.getByRole('radio', { name: 'Xanh trà' })).toHaveClass('scheme-paper')
    await userEvent.click(screen.getByRole('radio', { name: 'Xanh trà' }))
    expect(onThemeChange).toHaveBeenLastCalledWith('sage')
  })

  it('follows the app with one switch, and leaves it for warm paper', async () => {
    const onThemeChange = vi.fn()
    const { unmount } = renderWithIntl(<ReaderThemePicker theme="sage" onThemeChange={onThemeChange} />)
    const follow = screen.getByRole('switch', { name: 'Theo giao diện app' })
    expect(follow).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(follow)
    expect(onThemeChange).toHaveBeenLastCalledWith('auto')
    unmount()
    renderWithIntl(<ReaderThemePicker theme="auto" onThemeChange={onThemeChange} />)
    await userEvent.click(screen.getByRole('switch', { name: 'Theo giao diện app' }))
    expect(onThemeChange).toHaveBeenLastCalledWith('sepia')
    expect(screen.getAllByRole('radio').some((option) => option.getAttribute('aria-checked') === 'true')).toBe(false)
  })
})
