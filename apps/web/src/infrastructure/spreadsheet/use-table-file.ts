import { useState } from 'react'

import { readImportRows } from './read-table-file'

export function useTableFile(onRead?: (rows: string[][]) => void) {
  const [fileName, setFileName] = useState<string | undefined>(undefined)
  const [rows, setRows] = useState<string[][] | null>(null)
  const [readFailed, setReadFailed] = useState(false)

  const read = (file: File) => {
    setFileName(file.name)
    setReadFailed(false)
    readImportRows(file).then(
      (next) => {
        setRows(next)
        onRead?.(next)
      },
      () => {
        setRows(null)
        setReadFailed(true)
      },
    )
  }
  return { fileName, rows, readFailed, read }
}
