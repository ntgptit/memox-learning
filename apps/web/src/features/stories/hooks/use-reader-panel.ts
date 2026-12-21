import { useCallback, useMemo, useState } from 'react'

export type ReaderLayout = 'docked' | 'floating' | 'sheet'
export type ReaderTab = 'lookup' | 'words' | 'comments'
export type PanelAnchor = { at: 'view' } | { at: 'block'; blockId: string } | { at: 'end' }

export interface ActiveTerm {
  blockId: string
  termId: string
}

interface PanelState {
  open: boolean
  tab: ReaderTab
  anchor: PanelAnchor
  thread: string | null
  term: ActiveTerm | null
  floating: boolean
}

export interface ReaderPanel extends PanelState {
  openTerm: (term: ActiveTerm) => void
  pickTerm: (term: ActiveTerm) => void
  closeTerm: (termId: string) => void
  anchorTo: (blockId: string) => void
  toggleTab: (tab: 'words' | 'comments') => void
  openComments: (blockId: string | null) => void
  setTab: (tab: ReaderTab) => void
  close: () => void
}

const VIEW: PanelAnchor = { at: 'view' }
const START: PanelState = { open: false, tab: 'words', anchor: VIEW, thread: null, term: null, floating: false }

function closed(state: PanelState): PanelState {
  return { ...state, open: false, term: state.floating ? state.term : null }
}

function withTerm(state: PanelState, term: ActiveTerm, layout: ReaderLayout): PanelState {
  if (layout === 'sheet') return { ...state, open: true, tab: 'lookup', term, floating: false }
  if (layout === 'docked' && state.open && state.tab !== 'comments') return { ...state, tab: 'lookup', term, floating: false, anchor: { at: 'block', blockId: term.blockId } }
  return { ...state, term, floating: true }
}

export function useReaderPanel(layout: ReaderLayout): ReaderPanel {
  const [state, setState] = useState<PanelState>(START)

  const openTerm = useCallback((term: ActiveTerm) => setState((current) => withTerm(current, term, layout)), [layout])
  const pickTerm = useCallback((term: ActiveTerm) => setState((current) => ({ ...current, open: true, tab: 'lookup', term, floating: false })), [])
  const closeTerm = useCallback((termId: string) => setState((current) => (current.floating && current.term?.termId === termId ? { ...current, term: null, floating: false } : current)), [])
  const anchorTo = useCallback((blockId: string) => setState((current) => ({ ...current, anchor: { at: 'block', blockId } })), [])
  const toggleTab = useCallback(
    (tab: 'words' | 'comments') =>
      setState((current) => {
        if (current.open && current.tab === tab) return closed(current)
        return { ...current, open: true, tab, anchor: VIEW, thread: tab === 'comments' ? null : current.thread, term: current.floating ? null : current.term, floating: false }
      }),
    [],
  )
  const openComments = useCallback(
    (blockId: string | null) =>
      setState((current) => ({ ...current, open: true, tab: 'comments', thread: blockId, anchor: blockId === null ? { at: 'end' } : { at: 'block', blockId }, term: current.floating ? null : current.term, floating: false })),
    [],
  )
  const setTab = useCallback((tab: ReaderTab) => setState((current) => ({ ...current, tab })), [])
  const close = useCallback(() => setState(closed), [])

  return useMemo(
    () => ({ ...state, openTerm, pickTerm, closeTerm, anchorTo, toggleTab, openComments, setTab, close }),
    [state, openTerm, pickTerm, closeTerm, anchorTo, toggleTab, openComments, setTab, close],
  )
}
