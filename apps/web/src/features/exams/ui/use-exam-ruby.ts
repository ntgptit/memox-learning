import { createContext, useContext } from 'react'

export const ExamRubyContext = createContext<boolean>(true)

export function useExamRuby(): boolean {
  return useContext(ExamRubyContext)
}
