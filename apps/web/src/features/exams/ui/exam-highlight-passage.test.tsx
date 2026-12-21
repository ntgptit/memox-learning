import { fireEvent, render, screen } from '@testing-library/react'
import { IntlProvider } from 'react-intl'
import { describe, expect, it, vi } from 'vitest'

import { MESSAGES } from '@/l10n/messages'

import { ExamHighlightPassage } from './exam-highlight-passage'
import { ExamRubyProvider } from './exam-text'

function wrap(ui: React.ReactNode) {
  return (
    <IntlProvider locale="vi" messages={MESSAGES.vi}>
      {ui}
    </IntlProvider>
  )
}

describe('ExamHighlightPassage ruby support', () => {
  it('renders <ruby> and <rt> without literal braces or pipes and detects script lang', () => {
    const { container } = render(
      wrap(
        <ExamRubyProvider showRuby>
          <ExamHighlightPassage text="これは{漢字|かんじ}の文です。" />
        </ExamRubyProvider>,
      ),
    )
    const passage = container.querySelector('[data-highlight-passage]')
    expect(passage?.getAttribute('lang')).toBe('ja')
    expect(container.querySelector('ruby')).not.toBeNull()
    expect(container.querySelector('rt')?.textContent).toBe('かんじ')
    expect(passage?.textContent).not.toContain('{')
    expect(passage?.textContent).not.toContain('|')
  })

  it('hides <rt> when ExamRubyProvider disables ruby while preserving highlights and underlines', () => {
    const { container } = render(
      wrap(
        <ExamRubyProvider showRuby={false}>
          <ExamHighlightPassage
            text="__{漢字|かんじ}__を学ぶ"
            highlights={[{ id: 'h1', start: 0, end: 2, tone: 'warm' }]}
          />
        </ExamRubyProvider>,
      ),
    )
    expect(container.querySelector('ruby')).toBeNull()
    expect(container.querySelector('rt')).toBeNull()
    expect(container.querySelector('u')?.textContent).toBe('漢字')
    expect(container.querySelector('mark')?.textContent).toBe('漢字')
  })

  it('computes identical base-text selection offsets with ruby enabled by skipping <rt>', () => {
    const onAddHighlight = vi.fn()
    const { container } = render(
      wrap(
        <ExamRubyProvider showRuby>
          <ExamHighlightPassage text="A{漢字|かんじ}B" onAddHighlight={onAddHighlight} />
        </ExamRubyProvider>,
      ),
    )
    const passage = container.querySelector('[data-highlight-passage]') as HTMLElement
    const firstText = passage.firstChild as Text
    const lastText = passage.lastChild as Text
    const range = document.createRange()
    range.setStart(firstText, 0)
    range.setEnd(lastText, 1)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    fireEvent.mouseUp(passage)
    fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu vàng' }))

    expect(onAddHighlight).toHaveBeenCalledWith(0, 4, 'warm')
  })

  it('wraps an annotated run in a single <ruby> with partial <mark> highlight nested inside', () => {
    const { container } = render(
      wrap(
        <ExamRubyProvider showRuby>
          <ExamHighlightPassage
            text="{東京|とうきょう}"
            highlights={[{ id: 'h-partial', start: 1, end: 2, tone: 'warm' }]}
          />
        </ExamRubyProvider>,
      ),
    )

    const rubies = container.querySelectorAll('ruby')
    expect(rubies).toHaveLength(1)
    const ruby = rubies[0]!
    const mark = ruby.querySelector('mark')
    const rt = ruby.querySelector('rt')
    expect(mark?.textContent).toBe('京')
    expect(rt?.textContent).toBe('とうきょう')
    expect(ruby.textContent).toBe('東京とうきょう')
  })
})
