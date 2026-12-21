import { create } from 'zustand'

export const useStudyFocusStore = create<{ studying: boolean }>(() => ({ studying: false }))

export function setStudying(studying: boolean): void {
  useStudyFocusStore.setState({ studying })
}
