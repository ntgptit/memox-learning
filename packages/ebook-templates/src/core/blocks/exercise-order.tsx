import type { ReactNode } from 'react'

import type { EbookRuntimeHost } from '../host/runtime-host.ts'
import { BookChoiceButton, BookGradeBadge, BookItemHint, renderInlineEmphasis, stripInlineEmphasis } from '../primitives/index.ts'
import type { EbookExerciseBlock } from '../schema/index.ts'
import { AudioTrigger } from './audio-trigger.tsx'
import { BilingualPrompt, NumberedRow, renderItemMedia, type ExerciseSession } from './exercise-session.tsx'

type OrderBlock = Extract<EbookExerciseBlock, { kind: 'exercise-order' }>

function renderOrderToken(host: EbookRuntimeHost, token: { text: string; assetId?: string }): ReactNode {
  const src = token.assetId ? host.resolveMediaUrl(token.assetId) : null
  if (!src) return renderInlineEmphasis(token.text)
  return (
    <>
      <img src={src} alt="" className="size-12 shrink-0 rounded object-cover" />
      <span>{renderInlineEmphasis(token.text)}</span>
    </>
  )
}

export function ExerciseOrderView({ block, session }: { block: OrderBlock; session: ExerciseSession }): ReactNode {
  const { host, coreKit, answersByItem, statusOf, lockedOf, refOf, hintIdOf, itemPromptPartsOf, changeAnswer } = session
  return (
    <div data-media-size={block.payload.mediaSize} className="flex flex-col gap-4">
      {block.payload.items.map((item, idx) => {
        const answer = answersByItem[item.itemId]
        const placed = answer?.kind === 'order' ? [...answer.optionIds] : []
        const st = statusOf(item.itemId)
        const isLocked = lockedOf(item.itemId)
        const promptParts = itemPromptPartsOf(item.itemId, item.prompt)
        const promptText = promptParts.source ?? promptParts.translated
        const itemMedia = renderItemMedia(session, item, promptText ?? `#${idx + 1}`, block.payload.mediaSize)
        const tokenMap = new Map(item.tokens.map((t) => [t.optionId, t]))
        const remaining = item.tokens.filter((t) => !placed.includes(t.optionId))
        const hintId = hintIdOf(item)
        const orderGroup =
          hintId === undefined
            ? {}
            : { role: 'group' as const, 'aria-label': stripInlineEmphasis(promptText ?? `#${idx + 1}`), 'aria-describedby': hintId }
        return (
          <div key={item.itemId} className="flex flex-col gap-2">
            <NumberedRow number={<coreKit.ItemNumber value={idx + 1} />}>
              {itemMedia}
              <BilingualPrompt {...promptParts} className="text-pretty text-sm" />
              {item.audioCue ? <AudioTrigger cue={item.audioCue} /> : null}
              <BookGradeBadge status={st} label={st ? host.t(`ebook.grade.${st}`) : undefined} />
            </NumberedRow>
            <BookItemHint id={hintId} text={item.hint} />
            <div {...orderGroup} data-order-placed="" className="flex min-h-11 flex-wrap gap-1.5 rounded-xl border border-dashed border-[var(--eb-paper-edge)] p-2">
              {placed.map((optId) => (
                <BookChoiceButton
                  key={optId}
                  disabled={isLocked}
                  selected
                  onClick={() => {
                    if (isLocked) return
                    changeAnswer(refOf(item.itemId), { kind: 'order', optionIds: placed.filter((id) => id !== optId) })
                  }}
                >
                  {renderOrderToken(host, tokenMap.get(optId) ?? { optionId: optId, text: optId })}
                </BookChoiceButton>
              ))}
            </div>
            <div {...orderGroup} data-order-tokens="" className="flex flex-wrap gap-1.5">
              {remaining.map((tok) => (
                <BookChoiceButton
                  key={tok.optionId}
                  disabled={isLocked}
                  selected={false}
                  onClick={() => {
                    if (isLocked) return
                    changeAnswer(refOf(item.itemId), { kind: 'order', optionIds: [...placed, tok.optionId] })
                  }}
                >
                  {renderOrderToken(host, tok)}
                </BookChoiceButton>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
