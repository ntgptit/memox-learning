export interface TipTitle {
  label?: string
  heading?: string
}

const MAX_LABEL_LENGTH = 20
const LABELLED_HEADING = /^([^:*_=[\]{}]{1,20}):\s+(\S.*)$/su

export function splitTipTitle(title: string): TipTitle {
  const labelled = LABELLED_HEADING.exec(title)
  if (labelled) return { label: labelled[1], heading: labelled[2] }
  return title.length <= MAX_LABEL_LENGTH ? { label: title } : { heading: title }
}
