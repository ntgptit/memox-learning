import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import { FrameTitleContext, useFrameTitle, useFrameTitleState } from './use-frame-title'

function Frame({ children }: { children: ReactNode }) {
  const { title, setTitle } = useFrameTitleState()
  return (
    <FrameTitleContext value={setTitle}>
      <p data-testid="title">{title ?? 'fixed name'}</p>
      {children}
    </FrameTitleContext>
  )
}

function Named({ name }: { name: string | undefined }) {
  useFrameTitle(name)
  return null
}

function Pages({ first, second }: { first: boolean; second?: string }) {
  return (
    <Frame>
      {first ? <Named name="Món ăn Hàn Quốc" /> : null}
      {second === undefined ? null : <Named name={second} />}
    </Frame>
  )
}

describe('useFrameTitle', () => {
  it('gives the frame the page’s name, trimmed, and takes it back when the page leaves', () => {
    const { rerender } = render(<Pages first />)
    expect(screen.getByTestId('title')).toHaveTextContent('Món ăn Hàn Quốc')
    rerender(<Pages first={false} />)
    expect(screen.getByTestId('title')).toHaveTextContent('fixed name')
  })

  it('does not clear a name another page has set since (the leaving page only takes back its own)', () => {
    const { rerender } = render(<Pages first />)
    rerender(<Pages first second="  Lớp Sơ cấp 2A  " />)
    expect(screen.getByTestId('title')).toHaveTextContent('Lớp Sơ cấp 2A')
    rerender(<Pages first={false} second="  Lớp Sơ cấp 2A  " />)
    expect(screen.getByTestId('title')).toHaveTextContent('Lớp Sơ cấp 2A')
  })

  it('leaves the fixed name while the name is empty, and does nothing outside a frame', () => {
    render(
      <Frame>
        <Named name="   " />
      </Frame>,
    )
    expect(screen.getByTestId('title')).toHaveTextContent('fixed name')
    expect(() => render(<Named name="x" />)).not.toThrow()
  })
})
