import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useReaderPanel, type ReaderLayout } from './use-reader-panel'

const WORD = { blockId: 'p2', termId: 't1' }

function panelIn(layout: ReaderLayout) {
  return renderHook(({ mode }) => useReaderPanel(mode), { initialProps: { mode: layout } })
}

describe('useReaderPanel (29.7, SCR-C-STORY-READER)', () => {
  it('opens a tapped word in a floating card while the panel is closed or shows comments', () => {
    const { result } = panelIn('docked')
    act(() => result.current.openTerm(WORD))
    expect(result.current).toMatchObject({ open: false, term: WORD, floating: true })
    act(() => result.current.openComments('p1'))
    act(() => result.current.openTerm({ blockId: 'p3', termId: 't9' }))
    expect(result.current).toMatchObject({ open: true, tab: 'comments', floating: true, term: { termId: 't9' } })
  })

  it('shows a tapped word in the look-up tab beside its paragraph when the panel shows words', () => {
    const { result } = panelIn('docked')
    act(() => result.current.toggleTab('words'))
    expect(result.current).toMatchObject({ open: true, tab: 'words', anchor: { at: 'view' } })
    act(() => result.current.openTerm(WORD))
    expect(result.current).toMatchObject({ open: true, tab: 'lookup', term: WORD, floating: false, anchor: { at: 'block', blockId: 'p2' } })
  })

  it('keeps the panel where it is when a word is picked from the chapter words', () => {
    const { result } = panelIn('docked')
    act(() => result.current.toggleTab('words'))
    act(() => result.current.pickTerm(WORD))
    expect(result.current).toMatchObject({ tab: 'lookup', term: WORD, anchor: { at: 'view' } })
  })

  it('anchors paragraph comments at their paragraph, chapter comments at the chapter end, and the bar opens the chapter comments in view', () => {
    const { result } = panelIn('docked')
    act(() => result.current.openComments('p4'))
    expect(result.current).toMatchObject({ open: true, tab: 'comments', thread: 'p4', anchor: { at: 'block', blockId: 'p4' } })
    act(() => result.current.openComments(null))
    expect(result.current).toMatchObject({ thread: null, anchor: { at: 'end' } })
    act(() => result.current.close())
    act(() => result.current.toggleTab('comments'))
    expect(result.current).toMatchObject({ open: true, tab: 'comments', thread: null, anchor: { at: 'view' } })
  })

  it('closes from the bar button of the tab it shows, and forgets the looked-up word', () => {
    const { result } = panelIn('docked')
    act(() => result.current.toggleTab('words'))
    act(() => result.current.openTerm(WORD))
    act(() => result.current.toggleTab('words'))
    expect(result.current).toMatchObject({ open: true, tab: 'words' })
    act(() => result.current.toggleTab('words'))
    expect(result.current).toMatchObject({ open: false, term: null })
  })

  it('opens the sheet on the look-up tab for a word tapped on a phone, and the floating card is gone once closed', () => {
    const { result } = panelIn('sheet')
    act(() => result.current.openTerm(WORD))
    expect(result.current).toMatchObject({ open: true, tab: 'lookup', term: WORD, floating: false })
    act(() => result.current.close())
    expect(result.current).toMatchObject({ open: false, term: null })
    const tablet = panelIn('floating')
    act(() => tablet.result.current.openTerm(WORD))
    act(() => tablet.result.current.closeTerm('t2'))
    expect(tablet.result.current).toMatchObject({ term: WORD, floating: true })
    act(() => tablet.result.current.closeTerm('t1'))
    expect(tablet.result.current).toMatchObject({ term: null, floating: false })
  })

  it('switches tabs without moving the panel, and moves it beside a paragraph the reader goes to', () => {
    const { result } = panelIn('docked')
    act(() => result.current.openComments('p4'))
    act(() => result.current.setTab('words'))
    expect(result.current).toMatchObject({ tab: 'words', anchor: { at: 'block', blockId: 'p4' } })
    act(() => result.current.anchorTo('p7'))
    expect(result.current).toMatchObject({ tab: 'words', anchor: { at: 'block', blockId: 'p7' } })
  })
})
