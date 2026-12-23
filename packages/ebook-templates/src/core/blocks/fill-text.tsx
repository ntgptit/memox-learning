import { Fragment, type ReactNode } from 'react'

import { useKit } from '../kit/context.tsx'
import { BookBlankInput, renderInlineEmphasis, type BookBlankInputProps } from '../primitives/index.ts'

/** Text of a fill segment, on the printed lines when the kit splits them. */
export function FillText({ text }: { text: string }): ReactNode {
  const { strategies } = useKit()
  const lines = strategies.text?.splitFillText(text) ?? [text]
  if (lines.length === 1) return <span>{renderInlineEmphasis(text)}</span>
  return lines.map((line, lineIdx) => (
    <Fragment key={String(lineIdx)}>
      {lineIdx > 0 ? <span aria-hidden="true" data-segment-break="" className="h-0 basis-full" /> : null}
      {line.length > 0 ? <span>{renderInlineEmphasis(line)}</span> : null}
    </Fragment>
  ))
}

/** A blank whose width the kit may take from the printed answers. */
export function AnswerBlankInput({
  acceptedAnswers,
  ...input
}: BookBlankInputProps & { acceptedAnswers: readonly string[] | undefined }): ReactNode {
  const { strategies } = useKit()
  return <BookBlankInput {...input} minChars={strategies.text?.blankMinChars(acceptedAnswers)} />
}
