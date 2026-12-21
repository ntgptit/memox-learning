import { useEffect, useMemo, useRef, useState } from 'react'

import type { AuthoringGroup, MediaRef } from '../domain/exam-authoring'
import { assign, extendMatching, imageSlotsOf, withoutImageFile, type Matching } from '../domain/image-match'

export interface UploadedImage {
  ref: MediaRef
  preview: string
}

export function useImageMatch(groups: readonly AuthoringGroup[]) {
  const slots = useMemo(() => imageSlotsOf(groups), [groups])
  const [files, setFiles] = useState<UploadedImage[]>([])
  const [matching, setMatching] = useState<Matching>({ bySlot: {}, unmatched: [] })
  const previews = useRef<string[]>([])
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), [])

  return {
    slots, files, matching,
    add: (added: { ref: MediaRef; file: File }[]) => {
      const next = added.map(({ ref, file }) => {
        const preview = URL.createObjectURL(file)
        previews.current.push(preview)
        return { ref, preview }
      })
      setMatching((current) => extendMatching(slots, current, next.map((one) => one.ref.name), files.length))
      setFiles((current) => [...current, ...next])
    },
    remove: (index: number) => {
      setMatching((current) => withoutImageFile(current, index, files.length))
      setFiles((current) => current.filter((_, at) => at !== index))
    },
    assign: (slotKey: string, file: number | null) => setMatching((current) => assign(current, slotKey, file, files.length)),
  }
}

export type ImageMatchState = ReturnType<typeof useImageMatch>
