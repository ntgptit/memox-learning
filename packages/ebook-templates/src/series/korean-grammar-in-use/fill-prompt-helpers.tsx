import { createContext, type ReactNode } from 'react'

import { explanationLangAttrs, type BilingualParts } from '../../core/explanation/lang-attrs.ts'
import { useHost } from '../../core/kit/context.tsx'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import type { FillItemRenderProps } from '../../core/strategies/contracts.ts'

export const KgiuPageKindContext = createContext<string | undefined>(undefined)

const SPEAKER_COLON_RE = /^([가-힣A-Za-z0-9]{1,4}\s*:)\s+([\s\S]+)$/
const SPEAKER_BARE_RE = /^(가|나|다|라|마|바|남자|여자|A|B)\s+([\s\S]+)$/
const LEADING_CIRCLED_RE = /^(\s*[①-⑩])\s+([\s\S]+)$/

export interface ParsedSpeakerTurn {
  readonly speaker: string
  readonly text: string
}

export function parseMultilineDialogue(raw: string): readonly ParsedSpeakerTurn[] | null {
  if (!raw.includes('\n')) return null
  const lines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
  if (lines.length < 2) return null

  const tryMatch = (re: RegExp): ParsedSpeakerTurn[] | null => {
    const out: ParsedSpeakerTurn[] = []
    for (const line of lines) {
      const m = re.exec(line)
      if (!m || !m[1] || !m[2]) return null
      out.push({ speaker: m[1].trim(), text: m[2] })
    }
    return out
  }

  return tryMatch(SPEAKER_COLON_RE) ?? tryMatch(SPEAKER_BARE_RE)
}

export function splitLeadingCircledBadge(raw: string): { readonly badge: string | null; readonly body: string } {
  const m = LEADING_CIRCLED_RE.exec(raw)
  if (!m || !m[1] || !m[2]) return { badge: null, body: raw }
  return { badge: m[1].trim(), body: m[2] }
}

export function KgiuStructuredText({ text, className, explanationLang }: { text: string; className?: string; explanationLang?: string }): ReactNode {
  const turns = parseMultilineDialogue(text)
  if (turns !== null) {
    return (
      <div
        data-kgiu-dialogue-turns="true"
        className={`grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-2.5 gap-y-1${className ? ` ${className}` : ''}`}
      >
        {turns.map((turn, idx) => (
          <div key={idx} className="contents">
            <span className="kgiu-turn-speaker shrink-0 font-sans font-semibold">{renderInlineEmphasis(turn.speaker)}</span>
            <span {...explanationLangAttrs(explanationLang)} className="min-w-0 text-pretty">{renderInlineEmphasis(turn.text)}</span>
          </div>
        ))}
      </div>
    )
  }
  return <p {...explanationLangAttrs(explanationLang)} className={`whitespace-pre-line text-pretty${className ? ` ${className}` : ''}`}>{renderInlineEmphasis(text)}</p>
}

export function KgiuPromptTranslation({ translated, className }: { translated?: string; className?: string }): ReactNode {
  const host = useHost()
  if (!translated) return null
  return (
    <p
      lang={host.translationLang}
      className={`kgiu-translation-line whitespace-pre-line text-pretty${className ? ` ${className}` : ''}`}
    >
      {renderInlineEmphasis(translated)}
    </p>
  )
}

export function KgiuItemSourceBox({
  itemId,
  source,
  translated,
  explanationLang,
}: BilingualParts & {
  itemId: string
}): ReactNode {
  if (!source && !translated) return null
  return (
    <div data-fill-item-prompt={itemId} data-kgiu-item-source="true" className="kgiu-item-source-box flex flex-col gap-1.5">
      {source ? <KgiuStructuredText text={source} explanationLang={explanationLang} className="kgiu-item-source-text leading-relaxed" /> : null}
      <KgiuPromptTranslation translated={translated} />
    </div>
  )
}

export function KgiuItemHeadline({
  itemId,
  source,
  translated,
  explanationLang,
  centered,
}: BilingualParts & {
  itemId: string
  centered?: boolean
}): ReactNode {
  if (!source && !translated) return null
  return (
    <div
      data-fill-item-prompt={itemId}
      data-kgiu-item-headline={centered ? 'centered' : 'left'}
      className={`kgiu-item-headline flex flex-col gap-0.5${centered ? ' text-center' : ''}`}
    >
      {source ? <p {...explanationLangAttrs(explanationLang)} className="whitespace-pre-line text-pretty">{renderInlineEmphasis(source)}</p> : null}
      <KgiuPromptTranslation translated={translated} />
    </div>
  )
}

export function KgiuInlinePromptCell({ source, translated, explanationLang }: BilingualParts): ReactNode {
  return (
    <div data-inline-item-prompt="" className="kgiu-inline-prompt min-w-0">
      {source ? <p {...explanationLangAttrs(explanationLang)} className="text-pretty">{renderInlineEmphasis(source)}</p> : null}
      <KgiuPromptTranslation translated={translated} />
    </div>
  )
}

export function hasFillPromptContent(props: FillItemRenderProps): boolean {
  return Boolean(props.promptParts.source || props.promptParts.translated)
}

export function renderKgiuItemBox(
  props: FillItemRenderProps,
  renderContext: (p: FillItemRenderProps) => ReactNode,
): ReactNode {
  if (props.isContext) return renderContext(props)
  const hasVisibleNumber = !props.hideNumber && props.number !== null
  const showPrompt = hasFillPromptContent(props)
  const flowBody = props.renderInlineFlowBody(hasVisibleNumber ? undefined : { flow: 'prose' })

  return (
    <div
      data-kgiu-item-box={props.itemId}
      data-given-item={props.isAllGiven ? 'true' : undefined}
      className="kgiu-item-box flex flex-col gap-2"
    >
      {hasVisibleNumber ? (
        <div data-numbered-row="" className="flex items-baseline gap-2">
          {props.number}
          {showPrompt ? <KgiuItemHeadline itemId={props.itemId} {...props.promptParts} /> : null}
        </div>
      ) : showPrompt ? (
        <KgiuItemHeadline itemId={props.itemId} {...props.promptParts} centered />
      ) : null}
      <div className={`flex min-w-0 flex-col gap-1.5${hasVisibleNumber ? ' sm:pl-7' : ''}`}>
        {props.hintHead}
        {flowBody}
        {props.openSamples}
      </div>
    </div>
  )
}

export function renderKgiuChapterTestStemItem(
  props: FillItemRenderProps,
  insideStem: boolean,
  renderContext: (p: FillItemRenderProps) => ReactNode,
): ReactNode {
  if (props.isContext) return renderContext(props)
  const showPrompt = hasFillPromptContent(props)
  const leadLines = showPrompt || insideStem ? 0 : props.leadLineCount
  const promptContent = leadLines > 0 ? (
    props.renderInlineFlowLineRange(0, leadLines)
  ) : showPrompt ? (
    <div data-fill-item-prompt={props.itemId} className="flex flex-col gap-1">
      {props.promptParts.source ? <KgiuStructuredText text={props.promptParts.source} explanationLang={props.promptParts.explanationLang} /> : null}
      <KgiuPromptTranslation translated={props.promptParts.translated} />
    </div>
  ) : null

  if (insideStem) {
    return (
      <div
        data-numbered-row={!props.hideNumber ? '' : undefined}
        data-given-item={props.isAllGiven ? 'true' : undefined}
        className="eb-f-item items-start text-base leading-relaxed"
      >
        {props.number}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div data-fill-stem-box="true" className="kgiu-choice-stem flex min-w-0 flex-col gap-1.5">
            {promptContent}
            {props.hintHead}
            {props.renderInlineFlowBody()}
          </div>
          {props.openSamples}
        </div>
      </div>
    )
  }

  return (
    <div
      data-numbered-row={!props.hideNumber ? '' : undefined}
      data-given-item={props.isAllGiven ? 'true' : undefined}
      className="eb-f-item items-start text-base leading-relaxed"
    >
      {props.number}
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div
          data-fill-stem-box="outside"
          className={`kgiu-choice-stem flex min-w-0 flex-col gap-2${
            props.itemMedia !== null ? ' sm:flex-row sm:items-start sm:gap-4' : ''
          }`}
        >
          {props.itemMedia ? <div className="shrink-0">{props.itemMedia}</div> : null}
          <div className="min-w-0 flex-1">{promptContent}</div>
        </div>
        {props.hintHead}
        {leadLines > 0
          ? props.renderInlineFlowLineRange(leadLines)
          : props.renderInlineFlowBody(props.itemMedia !== null ? { mediaPlacement: 'external' } : undefined)}
        {props.openSamples}
      </div>
    </div>
  )
}

export function renderKgiuContextItem(props: FillItemRenderProps): ReactNode {
  return (
    <div data-fill-context="true" className="flex items-baseline gap-2 text-base leading-relaxed text-[var(--eb-ink)]">
      {props.hasNumberedItems ? (
        <span aria-hidden="true" data-fill-context-spacer="" className="inline-block min-w-7 shrink-0" />
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {props.prompt}
        {props.hintHead}
        {props.renderInlineFlowBody()}
      </div>
    </div>
  )
}
