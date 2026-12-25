import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { renderWithRouter } from '../../../../tests/router'
import type { ExamFormat } from '../data/exam-catalogue'

import { ExamFormatCard } from './exam-format-card'

const topikOne: ExamFormat = { id: 'f1', code: 'topik-i', name: 'TOPIK I', skills: ['listening', 'reading'], levelMin: 1, levelMax: 2, examCount: 20 }
const topikTwo: ExamFormat = { ...topikOne, id: 'f2', code: 'topik-ii', name: 'TOPIK II', levelMin: 3, levelMax: 6, examCount: 15 }

async function card(format: ExamFormat) {
  const result = await renderWithRouter(
    <ul>
      <ExamFormatCard format={format} part="fmts/fmt" />
    </ul>,
  )
  return { ...result, link: await screen.findByRole('link') }
}

describe('ExamFormatCard (ACT-C-EXAM-HUB-FORMAT, TPK-CLI-02)', () => {
  it('is one link to the exams of the format, with its name, levels, exam parts and how many exams are open', async () => {
    const { link } = await card(topikOne)
    expect(link).toHaveAttribute('href', '/exams/formats/f1')
    for (const words of ['TOPIK I', 'Cấp 1–2', 'Nghe, Đọc', '20 đề đang mở', 'Xem đề']) expect(within(link).getByText(words)).toBeInTheDocument()
  })

  it('writes the delivery that ends a format name on the level line, so the title keeps to one line on a phone', async () => {
    const { link, unmount } = await card({ ...topikTwo, name: 'TOPIK II (PBT)' })
    for (const words of ['TOPIK II', 'Cấp 3–6 (PBT)']) expect(within(link).getByText(words)).toBeInTheDocument()
    unmount()
    const bare = await card({ ...topikTwo, name: 'TOPIK II (PBT)', levelMin: null, levelMax: null })
    expect(within(bare.link).getByText('TOPIK II (PBT)')).toBeInTheDocument()
  })

  it('writes the exam parts as words, not as chips', async () => {
    const { container } = await card(topikOne)
    expect(container.querySelector('[data-slot="badge"]')).toBeNull()
  })

  it('stands on the exam ground with the answer sheet, and TOPIK II on the violet ground with the writing sheet', async () => {
    const first = await card(topikOne)
    expect(first.link).toHaveClass('bg-pillar-exam')
    expect(first.container.querySelector('[data-slot="answer-sheet"]')).not.toBeNull()
    expect(first.container.querySelector('[data-slot="writing-sheet"]')).toBeNull()
    first.unmount()
    const second = await card(topikTwo)
    expect(second.link).toHaveClass('bg-accent')
    expect(second.container.querySelector('[data-slot="writing-sheet"]')).not.toBeNull()
  })

  it('gives a format added later the answer sheet', async () => {
    const { container, link } = await card({ ...topikOne, id: 'f3', code: 'eps-topik', name: 'EPS-TOPIK' })
    expect(link).toHaveClass('bg-pillar-exam')
    expect(container.querySelector('[data-slot="answer-sheet"]')).not.toBeNull()
  })

  it('keeps one sheet inside the card as decoration: in the flow, never pulled over an edge (owner 2026-12-23)', async () => {
    const { link } = await card(topikTwo)
    const sheets = link.querySelectorAll('[data-object]')
    expect(sheets).toHaveLength(1)
    expect(sheets[0]).toHaveAttribute('aria-hidden', 'true')
    expect([...sheets[0]!.classList].filter((name) => /(?:^|:)(?:-|absolute|fixed)/.test(name) || /(?:^|:)m[trbl]?-/.test(name))).toEqual([])
    expect(link).not.toHaveClass('overflow-hidden')
  })

  it('keeps its text on the left and its sheet on the right, centred, at every width', async () => {
    const { link } = await card(topikTwo)
    expect(link).toHaveClass('flex', 'items-center', 'justify-between')
    expect([...link.classList].filter((name) => /flex-(?:col|row)$/.test(name))).toEqual([])
    expect([...link.querySelector('[data-object]')!.classList].filter((name) => /self-/.test(name))).toEqual([])
  })

  it.each([
    ['the answer sheet', topikOne],
    ['the writing sheet', topikTwo],
  ])('draws %s as a low line picture with no shadow, no solid head and no colour but the one of its card (owner 2026-12-23)', async (_name, format) => {
    const { link } = await card(format)
    const sheet = link.querySelector('[data-object]')!
    expect(link).toHaveClass('min-h-26')
    expect(sheet).toHaveClass('h-18', 'md:h-30')
    expect(sheet.outerHTML).not.toMatch(/shadow|var\(--|fill-primary|fill-foreground/)
    const inks = new Set([...sheet.querySelectorAll('[class]')].flatMap((node) => [...node.classList]).filter((name) => /^(?:fill|stroke)-/.test(name)).map((name) => name.replace(/^(?:fill|stroke)-/, '').replace(/\/\d+$/, '')))
    expect([...inks].sort()).toEqual([format === topikTwo ? 'accent-foreground' : 'pillar-exam-foreground', 'card'].sort())
  })

  it.each([
    ['the answer sheet', topikOne],
    ['the writing sheet', topikTwo],
  ])('fades the edge and the folded corner of %s as one group, so no darker dot shows where their lines meet', async (_name, format) => {
    const { link } = await card(format)
    const outline = link.querySelector('[data-object] .opacity-50')
    expect(outline?.querySelectorAll('path')).toHaveLength(2)
    expect(outline?.outerHTML).not.toMatch(/stroke-[a-z-]+\/\d/)
  })

  it.each([
    ['no level range', { levelMin: null, levelMax: null }, 'Nghe, Đọc'],
    ['no exam part yet', { skills: [] }, 'Cấp 1–2'],
  ] as const)('leaves no stray full stop or empty line with %s', async (_name, overrides, line) => {
    const { container } = await card({ ...topikOne, ...overrides })
    expect(container.querySelector('[data-part="fmts/fmt/stack/meta"]')).toHaveTextContent(new RegExp(`^${line}$`))
  })

  it('draws no line at all when neither the levels nor the parts are known', async () => {
    const { container } = await card({ ...topikOne, skills: [], levelMin: null, levelMax: null })
    expect(container.querySelector('[data-part="fmts/fmt/stack/meta"]')).toBeNull()
  })

  it('names a single level once', async () => {
    const { link } = await card({ ...topikOne, levelMin: 2, levelMax: 2 })
    expect(within(link).getByText('Cấp 2')).toBeInTheDocument()
  })

  it('uses type-heading instead of page-title size so format cards never overpower the section heading or hero stage', async () => {
    const { container } = await card(topikTwo)
    const heading = container.querySelector('[data-part="fmts/fmt/stack/h2"]')
    expect(heading).toHaveClass('type-heading')
    expect(heading).not.toHaveClass('type-title')
  })
})
