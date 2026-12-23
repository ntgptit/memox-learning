import type { ReactNode } from 'react'

function markerKind(marker: string): 'number' | 'bulb' | 'colon' | 'sign' {
  if (/^\d+$/.test(marker)) return 'number'
  if (marker === '✎') return 'bulb'
  return marker === ':' ? 'colon' : 'sign'
}

/** The sign in front of a note: a number, a printed light bulb for a remark, or the sign itself. */
export function KgiuNoteMarker({ marker }: { marker: string }): ReactNode {
  const kind = markerKind(marker)
  return (
    <span data-marker-kind={kind} className="kgiu-note-marker shrink-0 font-bold">
      {kind === 'bulb' ? (
        <svg aria-hidden="true" viewBox="0 0 24 24" className="kgiu-note-bulb inline-block" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 17c0-2.4-3-3.6-3-7a6 6 0 0 1 12 0c0 3.4-3 4.6-3 7Z" />
          <path d="M9.5 20h5M11 22.5h2M2 10h1M21 10h1M4.5 3.5l.8.8M19.5 3.5l-.8.8M12 1v1" />
        </svg>
      ) : (
        marker
      )}
    </span>
  )
}
