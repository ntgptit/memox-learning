import type { EbookOptionalCapabilities } from '../../../core/kit/contract.ts'
import { renderInlineEmphasis, stripInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import { SejongIllustrationFrame } from './content.tsx'
import { useSejongBlockAppearance } from './frames.tsx'

const PARTICLE_BANK_RE = /^(은|는|이|가|을|를|에|에서|의|와|과|하고|도|만|에게|한테|부터|까지|으로|로)$/
const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧']

export const SejongWordBank: NonNullable<EbookOptionalCapabilities['WordBank']> = ({ words }) => {
  const appearance = useSejongBlockAppearance()
  if (appearance === 'sj-item-chips') {
    return (
      <div
        data-sj-word-bank=""
        data-sj-bank=""
        data-sj-item-chips="true"
        data-sj-chip-count={String(words.length)}
        className="sj-word-bank sj-word-bank-item-chips flex items-center"
      >
        <div className="sj-word-bank-items sj-item-chips-list grid min-w-0 flex-1 items-center">
          {words.map((word, idx) => (
            <span key={`${word}-${String(idx)}`} className="sj-word-bank-item sj-item-chip inline-flex items-center justify-center leading-none">
              {renderInlineEmphasis(word)}
            </span>
          ))}
        </div>
      </div>
    )
  }
  if (appearance === 'sj-bank-rows') {
    const splitIdx = words.findIndex((w) => stripInlineEmphasis(w).trim().startsWith('-'))
    const hasSplit = splitIdx > 0 && splitIdx < words.length
    const row1 = hasSplit ? words.slice(0, splitIdx) : words
    const row2 = hasSplit ? words.slice(splitIdx) : []
    return (
      <div
        data-sj-word-bank=""
        data-sj-bank=""
        data-sj-bank-rows={hasSplit ? 'split' : 'wrap'}
        className="sj-word-bank sj-word-bank-rows flex flex-col"
      >
        <div className="sj-bank-row sj-bank-row-1 flex flex-wrap items-center">
          <span aria-hidden="true" className="sj-word-bank-pill inline-flex shrink-0 items-center justify-center">보기</span>
          <div className="sj-word-bank-items flex min-w-0 flex-1 flex-wrap items-center">
            {row1.map((word, idx) => (
              <span key={`${word}-${String(idx)}`} className="sj-word-bank-item leading-none">{renderInlineEmphasis(word)}</span>
            ))}
          </div>
        </div>
        {row2.length > 0 ? (
          <div className="sj-bank-row sj-bank-row-2 flex flex-wrap items-center">
            <div className="sj-word-bank-items flex min-w-0 flex-1 flex-wrap items-center">
              {row2.map((word, idx) => (
                <span key={`${word}-${String(idx)}`} className="sj-word-bank-item leading-none">{renderInlineEmphasis(word)}</span>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    )
  }
  if (appearance === 'sj-bank-two-color') {
    const nouns = words.filter((w) => !PARTICLE_BANK_RE.test(stripInlineEmphasis(w).trim()))
    const particles = words.filter((w) => PARTICLE_BANK_RE.test(stripInlineEmphasis(w).trim()))
    return (
      <div data-sj-word-bank="" data-sj-bank="" data-sj-bank-two-color="true" className="sj-word-bank sj-word-bank-two flex flex-wrap items-center">
        <span aria-hidden="true" className="sj-word-bank-pill inline-flex shrink-0 items-center justify-center">보기</span>
        <div className="sj-word-bank-items sj-bank-two-list grid min-w-0 flex-1 items-center">
          {nouns.map((w, i) => <span key={w} data-sj-chip-slot={`n${String(i)}`} className="sj-word-bank-item sj-bank-chip-a inline-flex items-center justify-center">{renderInlineEmphasis(w)}</span>)}
          {particles.map((w, i) => <span key={w} data-sj-chip-slot={`p${String(i)}`} className="sj-word-bank-item sj-bank-chip-b inline-flex items-center justify-center">{renderInlineEmphasis(w)}</span>)}
        </div>
      </div>
    )
  }
  if (appearance === 'sj-day-table') {
    return (
      <div data-sj-word-bank="" data-sj-bank="" data-sj-day-table="true" className="sj-word-bank sj-word-bank-day flex flex-col">
        <div className="sj-word-bank-items sj-day-table-grid grid grid-cols-7">
          {words.map((word, idx) => (
            <span
              key={`${word}-${String(idx)}`}
              data-sj-day-row={idx < 7 ? '1' : undefined}
              data-sj-day-lead={idx === 7 || idx === 14 ? 'true' : undefined}
              className="sj-word-bank-item sj-day-cell inline-flex items-center justify-center leading-none"
            >
              {renderInlineEmphasis(word)}
            </span>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div data-sj-word-bank="" data-sj-bank="" className="sj-word-bank flex flex-wrap items-center">
      <span aria-hidden="true" className="sj-word-bank-pill inline-flex shrink-0 items-center justify-center">보기</span>
      <div className="sj-word-bank-items flex min-w-0 flex-1 flex-wrap items-center justify-around">
        {words.map((word) => <span key={word} className="sj-word-bank-item leading-none">{renderInlineEmphasis(word)}</span>)}
      </div>
    </div>
  )
}

export const SejongIllustrationGallery: NonNullable<EbookOptionalCapabilities['IllustrationGallery']> = ({
  items,
  columns,
  appearance,
}) => {
  if (appearance === 'sj-numbered-pictures') {
    return (
      <div data-appearance={appearance} data-sj-gallery="numbered-pictures" data-sj-items="" className="sj-gallery sj-numbered-pictures grid grid-cols-2 sm:grid-cols-3">
        {items.map((item, idx) => {
          const numText = item.caption?.trim() || `${String(idx + 1)})`
          return (
            <div key={item.itemId} data-sj-item={item.itemId} className="sj-gallery-item sj-numpic-item flex items-start">
              <span data-sj-number="" className="sj-numpic-num shrink-0">{renderInlineEmphasis(numText)}</span>
              <SejongIllustrationFrame src={item.src} alt={item.alt} />
            </div>
          )
        })}
      </div>
    )
  }
  if (appearance === 'sj-picture-strip') {
    return (
      <div data-appearance={appearance} data-sj-gallery="picture-strip" data-sj-items="" className="sj-gallery sj-picture-strip grid grid-cols-2 sm:grid-cols-4">
        {items.map((item) => (
          <div key={item.itemId} data-sj-item={item.itemId} className="sj-gallery-item sj-strip-item grid">
            <SejongIllustrationFrame src={item.src} alt={item.alt} />
          </div>
        ))}
      </div>
    )
  }
  if (appearance === 'sj-order-gallery') {
    const colClass = items.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'
    return (
      <div data-appearance={appearance} data-sj-gallery="order-gallery" data-sj-items="" className={`sj-gallery sj-order-gallery grid ${colClass}`}>
        {items.map((item, idx) => {
          const numText = item.caption?.trim() || CIRCLED_NUMS[idx] || `${String(idx + 1)})`
          return (
            <div key={item.itemId} data-sj-item={item.itemId} className="sj-gallery-item sj-og-item flex items-start">
              <span data-sj-number="" className="sj-og-num shrink-0">{renderInlineEmphasis(numText)}</span>
              <SejongIllustrationFrame src={item.src} alt={item.alt} />
            </div>
          )
        })}
      </div>
    )
  }
  const gridCols =
    items.length === 5 || appearance === 'sj-bank-chips'
      ? 'grid-cols-2 sm:grid-cols-5'
      : items.length === 4
        ? 'grid-cols-2 sm:grid-cols-4'
        : columns === 3
          ? 'grid-cols-2 sm:grid-cols-3'
          : 'grid-cols-2'
  return (
    <div
      data-appearance={appearance}
      data-sj-gallery=""
      data-sj-bank={appearance === 'sj-bank-chips' ? '' : undefined}
      data-sj-items=""
      className={`sj-gallery grid ${gridCols}`}
    >
      {items.map((item) => (
        <div key={item.itemId} data-sj-item={item.itemId} className="sj-gallery-item grid">
          <SejongIllustrationFrame src={item.src} alt={item.alt} caption={item.caption} />
        </div>
      ))}
    </div>
  )
}
