import { renderInlineEmphasis } from '../primitives/book-inline-text.tsx'
import { BookWriteArea } from '../primitives/book-write-area.tsx'
import { countWriteChars } from '../primitives/book-write-limit.tsx'
import type { WriteSurfaceStrategy } from './contracts.ts'

export const notebookWriteStrategy: WriteSurfaceStrategy = {
  id: 'notebook',
  countChars: countWriteChars,
  Container: ({ surface, mode, children }) => (
    <div
      data-write-surface={surface}
      className={
        surface !== 'default' && mode === 'crafted'
          ? 'eb-notebook-surface flex flex-col gap-4 rounded-2xl border p-4 pt-8 sm:p-5 sm:pt-8'
          : 'flex flex-col gap-3'
      }
    >
      {children}
    </div>
  ),
  Input: ({
    value,
    onChange,
    surface,
    lines,
    mode,
    status,
    disabled,
    ariaLabel,
    describedBy,
    lang,
    exampleGridLabel,
    exampleGridText,
  }) => (
    <div className="flex flex-col gap-2">
      {exampleGridText ? (
        <div data-wongoji-example-strip="" className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          {exampleGridLabel ? <span className="mr-2 font-semibold">{renderInlineEmphasis(exampleGridLabel)}</span> : null}
          <span>{renderInlineEmphasis(exampleGridText)}</span>
        </div>
      ) : null}
      <BookWriteArea
        value={value}
        surface={surface !== 'default' && mode === 'crafted' ? 'notebook' : 'default'}
        lines={lines}
        status={status}
        disabled={disabled}
        ariaLabel={ariaLabel}
        describedBy={describedBy}
        lang={lang}
        onChange={onChange}
      />
    </div>
  ),
}
