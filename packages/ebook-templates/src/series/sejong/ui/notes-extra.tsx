import type { ReactNode } from 'react'

import { renderInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'

export function SejongTipBulbSvg(): ReactNode {
  return (
    <span aria-hidden="true" className="sj-tip-disc inline-flex items-center justify-center">
      <svg viewBox="0 0 24 24" className="sj-tip-bulb-svg" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6" />
        <path d="M10 21h4" />
        <path d="M12 3a6 6 0 0 0-3.5 10.9c.7.5 1.1 1.3 1.2 2.1h4.6c.1-.8.5-1.6 1.2-2.1A6 6 0 0 0 12 3z" />
        <path d="M12 1v1" />
        <path d="M4.2 4.2l.8.8" />
        <path d="M19.8 4.2l-.8.8" />
      </svg>
    </span>
  )
}

export function renderSejongTipNote({
  tone,
  appearance,
  level,
  continuation,
  title,
  titleTranslation,
  body,
  translation,
  translationLang,
  indent,
}: {
  tone: string
  appearance?: string
  level?: 1 | 2 | 3
  continuation?: boolean
  title?: string
  titleTranslation?: string
  body?: string
  translation?: string
  translationLang?: string
  indent: string
}): ReactNode {
  const lines = body ? body.split('\n').map((l) => l.trim()).filter(Boolean) : []
  const trLines = translation ? translation.split('\n').map((l) => l.trim()).filter(Boolean) : []
  return (
    <aside
      data-tone={tone}
      data-appearance={appearance}
      data-note-level={level}
      data-continuation={continuation ? 'true' : undefined}
      data-sj-note="sj-tip"
      className={`sj-note sj-note-tip relative flex flex-col ${indent}`}
    >
      <SejongTipBulbSvg />
      {title ? (
        <p className="sj-tip-title">
          <span>{renderInlineEmphasis(title)}</span>
          {titleTranslation ? <span lang={translationLang} className="sj-gloss sj-tip-title-gloss">{renderInlineEmphasis(titleTranslation)}</span> : null}
        </p>
      ) : null}
      <div className="sj-tip-body flex flex-col">
        {lines.map((line, i) => {
          const isBullet = line.startsWith('•')
          const text = isBullet ? line.slice(1).trim() : line
          return (
            <div key={i} className="sj-tip-line flex flex-col">
              <p className="sj-tip-line-ko flex items-baseline">
                {isBullet ? <span aria-hidden="true" className="sj-tip-bullet shrink-0">•</span> : null}
                <span>{renderInlineEmphasis(text)}</span>
              </p>
              {trLines[i] ? <p lang={translationLang} className="sj-gloss sj-tip-line-vi">{renderInlineEmphasis(trLines[i]!)}</p> : null}
            </div>
          )
        })}
      </div>
    </aside>
  )
}

function splitAttentionBullets(text: string): readonly string[] {
  const trimmed = text.trim()
  if (!trimmed.startsWith('•')) return []
  return trimmed.split(/\n(?=•\s)/).map((part) => part.trim()).filter(Boolean)
}

function renderAttentionBullet(text: string, key: string, lang?: string): ReactNode {
  const lines = text.split('\n').filter((line) => line.trim().length > 0)
  return (
    <div key={key} lang={lang} className={lang ? 'sj-attention-bullet-vi sj-gloss flex flex-col' : 'sj-attention-bullet flex flex-col'}>
      {lines.map((line, idx) => (
        <p key={`${key}-${String(idx)}`} className={idx === 0 ? 'sj-attention-line-lead text-pretty' : 'sj-attention-line-sub text-pretty'}>
          {renderInlineEmphasis(line)}
        </p>
      ))}
    </div>
  )
}

export function renderSejongAttentionNote({
  tone,
  appearance,
  resolved,
  level,
  continuation,
  title,
  body,
  translation,
  translationLang,
  indent,
  children,
}: {
  tone: string
  appearance?: string
  resolved: 'sj-attention' | 'sj-attention-chips'
  level?: 1 | 2 | 3
  continuation?: boolean
  title?: string
  body?: string
  translation?: string
  translationLang?: string
  indent: string
  children: ReactNode
}): ReactNode {
  const isChips = resolved === 'sj-attention-chips'
  const chipLines = isChips && body ? body.split('\n').map((l) => l.trim()).filter(Boolean) : []
  const bullets = !isChips && body ? splitAttentionBullets(body) : []
  const isTwoCol = bullets.length >= 4
  const trBullets = translation ? splitAttentionBullets(translation) : []
  const pairedTr = isTwoCol && trBullets.length === bullets.length
  const leftBullets = isTwoCol ? bullets.slice(0, 2) : []
  const rightBullets = isTwoCol ? bullets.slice(2) : []
  return (
    <aside
      data-tone={tone}
      data-appearance={appearance}
      data-note-level={level}
      data-continuation={continuation ? 'true' : undefined}
      data-sj-note={resolved}
      data-sj-attention-cols={isTwoCol ? '2' : '1'}
      className={`sj-note sj-note-attention relative flex flex-col ${indent}`}
    >
      <span aria-hidden="true" className="sj-attention-badge inline-flex items-center justify-center font-extrabold leading-none">!</span>
      {isChips && chipLines.length > 0 ? (
        <div className="sj-note-body sj-attention-body sj-attention-chips-body flex flex-col">
          {title ? <p className="sj-att-chip-title font-bold">{renderInlineEmphasis(title)}</p> : null}
          {chipLines.map((line, i) => (
            <p key={i} data-sj-att-line={String(i + 1)} className="sj-att-chip-line text-pretty">{renderInlineEmphasis(line)}</p>
          ))}
          {translation ? <p lang={translationLang} className="sj-gloss sj-attention-tr text-pretty">{renderInlineEmphasis(translation)}</p> : null}
        </div>
      ) : isTwoCol ? (
        <div className="sj-attention-body flex flex-col">
          <div className="sj-attention-cols grid grid-cols-1 sm:grid-cols-2">
            <div className="sj-attention-col flex flex-col">
              {leftBullets.map((b, i) => (
                <div key={`l-${String(i)}`} className="sj-attention-group flex flex-col">
                  {renderAttentionBullet(b, `lk-${String(i)}`)}
                  {pairedTr ? renderAttentionBullet(trBullets[i]!, `lv-${String(i)}`, translationLang) : null}
                </div>
              ))}
            </div>
            <div className="sj-attention-col flex flex-col">
              {rightBullets.map((b, i) => (
                <div key={`r-${String(i)}`} className="sj-attention-group flex flex-col">
                  {renderAttentionBullet(b, `rk-${String(i)}`)}
                  {pairedTr ? renderAttentionBullet(trBullets[i + 2]!, `rv-${String(i)}`, translationLang) : null}
                </div>
              ))}
            </div>
          </div>
          {translation && !pairedTr ? (
            <p lang={translationLang} className="sj-gloss sj-attention-tr text-pretty">{renderInlineEmphasis(translation)}</p>
          ) : null}
        </div>
      ) : (
        <div className="sj-note-body sj-attention-body min-w-0 text-pretty">{children}</div>
      )}
    </aside>
  )
}
