import type { EbookCustomBlockRenderProps } from '../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../core/primitives/book-inline-text.tsx'
import { translationKey } from '../../core/schema/index.ts'
import { pronunciationRuleBoxDataSchema } from './pronunciation-rule-box.schema.ts'

export {
  BOOK2_PRONUNCIATION_RULE_BOX_TYPE_ID,
  KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID,
  pronunciationRuleBoxDataSchema,
} from './pronunciation-rule-box.schema.ts'

export function renderPronunciationRuleBox({ blockId, data, fallbackText, mode, host }: EbookCustomBlockRenderProps) {
  const parsed = pronunciationRuleBoxDataSchema.safeParse(data)
  if (!parsed.success) {
    return (
      <aside className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground">
        <p className="whitespace-pre-line">{fallbackText}</p>
      </aside>
    )
  }

  const tabSource = parsed.data.tabLabel
  const tabRawTranslated = host.showTranslation ? host.translations[translationKey.customField(blockId, 'tabLabel')] : undefined
  const tabTranslated = tabRawTranslated && tabRawTranslated !== tabSource ? tabRawTranslated : undefined
  const ruleSource = parsed.data.ruleText
  const ruleRawTranslated = host.showTranslation ? host.translations[translationKey.customField(blockId, 'ruleText')] : undefined
  const ruleTranslated = ruleRawTranslated && ruleRawTranslated !== ruleSource ? ruleRawTranslated : undefined
  const hasTab = Boolean(tabSource || tabTranslated)
  const hasRule = Boolean(ruleSource || ruleTranslated)
  const headingId = hasTab ? `pronunciation-rule-${blockId}` : undefined
  const { examples } = parsed.data

  const tabContent =
    tabSource && tabTranslated ? (
      <>
        <span>{tabSource}</span>
        <span className="font-normal opacity-90"> · {tabTranslated}</span>
      </>
    ) : (
      tabSource ?? tabTranslated
    )

  if (mode === 'reading') {
    return (
      <aside
        data-custom-block="pronunciation-rule-box"
        aria-labelledby={headingId}
        className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-foreground"
      >
        {hasTab ? (
          <div id={headingId} className="mb-1 font-semibold">
            {tabContent}
          </div>
        ) : null}
        {hasRule ? (
          <div className="mb-2 flex flex-col gap-0.5">
            {ruleSource ? <p>{renderInlineEmphasis(ruleSource)}</p> : null}
            {ruleTranslated ? <p className="text-muted-foreground">{renderInlineEmphasis(ruleTranslated)}</p> : null}
          </div>
        ) : null}
        <ul className="flex flex-col gap-1">
          {examples.map((ex, idx) => (
            <li key={`${ex.written}-${idx}`}>
              <span className="font-medium">{renderInlineEmphasis(ex.written)}</span>{' '}
              <span className="text-muted-foreground">[{ex.spoken}]</span>
            </li>
          ))}
        </ul>
      </aside>
    )
  }

  return (
    <aside data-custom-block="pronunciation-rule-box" aria-labelledby={headingId} className="flex flex-col">
      {hasTab ? (
        <div id={headingId} className="kg-pronunciation-tab self-start rounded-t-lg px-3.5 py-1 text-sm font-semibold">
          {tabContent}
        </div>
      ) : null}
      <div
        className={`kg-paper flex flex-col gap-3 border p-4 shadow-xs ${
          hasTab ? 'rounded-b-xl rounded-tr-xl' : 'rounded-xl'
        }`}
      >
        {hasRule ? (
          <div className="flex max-w-prose flex-col gap-1">
            {ruleSource ? <p className="text-pretty text-sm leading-relaxed">{renderInlineEmphasis(ruleSource)}</p> : null}
            {ruleTranslated ? <p className="eb-muted-ink text-pretty text-sm leading-relaxed">{renderInlineEmphasis(ruleTranslated)}</p> : null}
          </div>
        ) : null}
        <ul className={`flex flex-col gap-1.5 text-sm ${hasRule ? 'border-t border-[var(--eb-paper-edge)] pt-2.5' : ''}`}>
          {examples.map((ex, idx) => (
            <li key={`${ex.written}-${idx}`} className="flex flex-wrap items-baseline gap-2">
              <span className="font-semibold">{renderInlineEmphasis(ex.written)}</span>
              <span className="kg-accent-ink font-medium">[{ex.spoken}]</span>
            </li>
          ))}
        </ul>
      </div>
    </aside>
  )
}
