import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ExamRubyProvider, ExamText } from './exam-text'

describe('ExamText ruby rendering', () => {
  it('renders <ruby> and <rt> for Japanese furigana when showRuby is true', () => {
    const { container } = render(
      <ExamRubyProvider showRuby>
        <ExamText text="これは{日本語|にほんご}のテストです。" />
      </ExamRubyProvider>,
    )
    const root = container.querySelector('[lang="ja"]')
    expect(root).not.toBeNull()
    expect(container.querySelector('ruby')).not.toBeNull()
    expect(container.querySelector('rt')?.textContent).toBe('にほんご')
  })

  it('hides <rt> readings when showRuby is false while keeping base text', () => {
    const { container } = render(
      <ExamRubyProvider showRuby={false}>
        <ExamText text="{漢字|かんじ}を勉強します" />
      </ExamRubyProvider>,
    )
    expect(container.querySelector('ruby')).toBeNull()
    expect(container.querySelector('rt')).toBeNull()
    expect(screen.getByText('漢字')).toBeInTheDocument()
  })

  it('preserves underlines alongside ruby annotations and detects Korean script', () => {
    const { container } = render(
      <ExamRubyProvider showRuby>
        <ExamText text="밑줄 __한국어__ 문장" />
      </ExamRubyProvider>,
    )
    expect(container.querySelector('[lang="ko"]')).not.toBeNull()
    expect(container.querySelector('u')?.textContent).toBe('한국어')
    expect(container.querySelector('ruby')).toBeNull()
  })
})
