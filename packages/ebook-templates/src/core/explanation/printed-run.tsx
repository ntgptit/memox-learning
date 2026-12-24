import type { ReactNode } from 'react'

import { explanationLangAttrs } from './lang-attrs.ts'

/** A printed text that shares its line with a speaker or a translation: it gets an element of its own only when it needs a language. */
export function PrintedRun({ explanationLang, children }: { explanationLang: string | undefined; children: ReactNode }): ReactNode {
  return explanationLang === undefined ? children : <span {...explanationLangAttrs(explanationLang)}>{children}</span>
}
