import type { ReactNode } from 'react'

import type { EbookCustomBlockRenderProps } from '../../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../../core/primitives/book-inline-text.tsx'
import { translationKey } from '../../../../core/schema/index.ts'
import { levelOpenerDataSchema } from '../model/custom-blocks.schema.ts'

export function renderLevelOpener({
  blockId,
  payloadVersion,
  data,
  fallbackText,
  mode,
  host,
}: EbookCustomBlockRenderProps): ReactNode {
  if (payloadVersion !== 1) {
    return (
      <div data-custom-block="level-opener" className="rounded-xl border border-border p-4 text-sm">
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackText)}</p>
      </div>
    )
  }

  const parsed = levelOpenerDataSchema.safeParse(data)
  if (!parsed.success) {
    return (
      <div data-custom-block="level-opener" className="rounded-xl border border-border p-4 text-sm">
        <p className="whitespace-pre-line">{renderInlineEmphasis(fallbackText)}</p>
      </div>
    )
  }

  const info = parsed.data
  const unit = info.levelUnit ?? '급'
  const tr = (key: string) => (host.showTranslation ? host.translations[key] : undefined)
  const blockTranslation = tr(translationKey.block(blockId))
  const groupsTranslation = tr(translationKey.customField(blockId, 'groups'))
  const translatedNotes = [blockTranslation, groupsTranslation].filter(
    (entry, idx, list): entry is string => entry !== undefined && entry.length > 0 && list.indexOf(entry) === idx,
  )
  const scoreLabelTr = tr(translationKey.customField(blockId, 'scoreLabel'))
  const scoreValueTr = tr(translationKey.customField(blockId, 'scoreValue'))
  const scoreTranslation = [scoreLabelTr, scoreValueTr].filter((v): v is string => v !== undefined && v.length > 0).join(' ') || undefined

  if (mode === 'reading') {
    return (
      <section data-custom-block="level-opener" className="flex flex-col gap-4">
        <header className="flex flex-wrap items-baseline gap-3 border-b border-border pb-3">
          <h1 className="text-3xl font-extrabold">
            {renderInlineEmphasis(info.levelNumber)}
            {renderInlineEmphasis(unit)}
          </h1>
          <span className="text-sm font-semibold text-muted-foreground">
            {renderInlineEmphasis(info.scoreLabel)} {renderInlineEmphasis(info.scoreValue)}
            {scoreTranslation ? ` · ${scoreTranslation}` : ''}
          </span>
        </header>
        {info.groups.map((group) => (
          <ul key={group.groupId} className="flex flex-col gap-2 text-sm">
            {group.rows.map((row, rIdx) => (
              <li key={rIdx} className="flex flex-wrap items-center gap-2">
                {row.nodes.map((node, nIdx) => (
                  <span key={nIdx} className="inline-flex items-center gap-1.5">
                    {nIdx > 0 ? <span aria-hidden="true">→</span> : null}
                    <span className="rounded border border-border px-2.5 py-1 font-medium">
                      {renderInlineEmphasis(node.label)}
                      {node.sublabel ? (
                        <>
                          {' '}
                          {renderInlineEmphasis(node.sublabel)}
                        </>
                      ) : null}
                    </span>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        ))}
        {translatedNotes.map((note, idx) => (
          <p key={idx} className="tr-translation-vi eb-muted-ink whitespace-pre-line text-pretty text-sm">
            {renderInlineEmphasis(note)}
          </p>
        ))}
      </section>
    )
  }

  return (
    <section data-custom-block="level-opener" className="tr-level-opener flex flex-col gap-8 pt-6 pb-8 sm:pt-10">
      <header className="flex flex-col items-end">
        <div className="flex items-end gap-1.5 pr-4 sm:pr-12">
          <span className="tr-level-num text-[88px] font-black leading-[0.82] tracking-tight sm:text-[132px]">
            {renderInlineEmphasis(info.levelNumber)}
          </span>
          <span className="tr-level-unit pb-2 text-3xl font-extrabold sm:pb-3 sm:text-5xl">
            {renderInlineEmphasis(unit)}
          </span>
        </div>
        <div className="tr-level-score-bar mt-1 flex w-full max-w-md items-center gap-2 rounded-l-md px-5 py-1.5 text-base font-bold sm:text-lg">
          <span aria-hidden="true" className="text-xs">▶</span>
          <span>{renderInlineEmphasis(info.scoreLabel)}</span>
          <span className="tr-level-score-val">{renderInlineEmphasis(info.scoreValue)}</span>
          {scoreTranslation ? <span className="text-xs font-normal opacity-90">· {renderInlineEmphasis(scoreTranslation)}</span> : null}
        </div>
      </header>

      <div className="flex flex-col gap-7 sm:px-4">
        {info.groups.map((group) => (
          <div key={group.groupId} className="flex flex-col gap-1.5">
            {group.rows.map((row, rIdx) => (
              <div key={rIdx} className="flex flex-wrap items-center gap-2">
                {row.nodes.map((node, nIdx) => (
                  <div key={nIdx} className="flex items-center gap-2">
                    {nIdx > 0 ? (
                      <span aria-hidden="true" className="tr-level-arrow text-xs font-bold">
                        ➡
                      </span>
                    ) : null}
                    <div className="tr-level-node flex min-h-10 min-w-[140px] flex-col items-center justify-center px-3 py-1.5 text-center text-xs leading-4 sm:min-w-[168px] sm:px-4 sm:text-sm">
                      <span className="font-semibold">{renderInlineEmphasis(node.label)}</span>
                      {node.sublabel ? <span className="opacity-95">{renderInlineEmphasis(node.sublabel)}</span> : null}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>

      {translatedNotes.map((note, idx) => (
        <p key={idx} className="tr-translation-vi eb-muted-ink whitespace-pre-line text-pretty text-sm sm:px-4">
          {renderInlineEmphasis(note)}
        </p>
      ))}
    </section>
  )
}
