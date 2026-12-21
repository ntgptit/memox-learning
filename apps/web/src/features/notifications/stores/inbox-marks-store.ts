import { create } from 'zustand'

import { mergeMarks, NO_LOCAL_MARKS, type LocalMarks } from '../domain/inbox'

interface InboxMarksState {
  owner: object | null
  marks: LocalMarks
  resetFor: (owner: object | null) => void
  add: (owner: object, marks: LocalMarks) => void
}

export const useInboxMarksStore = create<InboxMarksState>((set) => ({
  owner: null,
  marks: NO_LOCAL_MARKS,
  resetFor: (owner) => set({ owner, marks: NO_LOCAL_MARKS }),
  add: (owner, marks) => set((state) => ({ owner, marks: mergeMarks(state.owner === owner ? state.marks : NO_LOCAL_MARKS, marks) })),
}))
