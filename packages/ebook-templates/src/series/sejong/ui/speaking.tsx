import { useState } from 'react'

import { AudioTrigger } from '../../../core/blocks/audio-trigger.tsx'
import { bilingualText } from '../../../core/blocks/content-blocks.tsx'
import { SpeakingDrillView } from '../../../core/blocks/speaking-drill-view.tsx'
import { resolveTranslation } from '../../../core/blocks/translation-text.ts'
import { explanationLangAttrs } from '../../../core/explanation/lang-attrs.ts'
import { PrintedRun } from '../../../core/explanation/printed-run.tsx'
import { useHost } from '../../../core/kit/context.tsx'
import type { EbookOptionalCapabilities } from '../../../core/kit/contract.ts'
import { renderInlineEmphasis } from '../../../core/primitives/book-inline-text.tsx'
import { translationKey } from '../../../core/schema/index.ts'
import {
  SejongPhoneBubbleSvg,
  SejongPhoneHandsetSvg,
  SejongPhoneMicSvg,
  SejongPhoneSearchIconSvg,
  SejongPhoneStatusIconsSvg,
} from './phone-icons.tsx'
import { splitLeadingPromptNumber } from '../model/prompt-number.ts'
import { SEJONG_PHONE_VARIANT } from '../model/tokens.ts'

export const SejongSpeakingDrill: NonNullable<EbookOptionalCapabilities['SpeakingDrill']> = ({ block, mode }) => {
  const host = useHost()
  const [avatarFailed, setAvatarFailed] = useState(false)
  if (mode !== 'crafted' || block.payload.variant !== SEJONG_PHONE_VARIANT) {
    return <SpeakingDrillView block={block} />
  }

  const prompt = bilingualText(host, block.payload.prompt, translationKey.prompt(block.blockId))
  const { num, text } = splitLeadingPromptNumber(prompt.source)
  const avatarSrc = !avatarFailed && block.payload.modelAssetId ? host.resolveMediaUrl(block.payload.modelAssetId) : null

  const phones: Array<{
    readonly key: string
    readonly question: (typeof block.payload.modelLines)[number]
    readonly reply?: (typeof block.payload.modelLines)[number]
  }> = []
  for (let i = 0; i < block.payload.modelLines.length; i += 2) {
    const q = block.payload.modelLines[i]
    if (!q) continue
    phones.push({ key: q.lineId, question: q, reply: block.payload.modelLines[i + 1] })
  }

  return (
    <div data-speaking-variant={SEJONG_PHONE_VARIANT} data-sj-speaking="phone" className="sj-phone-drill flex flex-col">
      {text || prompt.translated || block.payload.audioCue ? (
        <div className="sj-phone-prompt flex flex-wrap items-baseline justify-between gap-2">
          <div className="sj-phone-prompt-row flex min-w-0 flex-wrap items-baseline">
            {num ? <span data-sj-prompt-num="" className="sj-prompt-num shrink-0 tabular-nums">{num}</span> : null}
            {text ? (
              <p {...explanationLangAttrs(prompt.explanationLang)} className="sj-block-prompt-source text-pretty">
                {renderInlineEmphasis(text)}
              </p>
            ) : null}
            {prompt.translated ? (
              <p lang={host.translationLang} className="sj-gloss sj-phone-prompt-gloss text-pretty">
                {renderInlineEmphasis(prompt.translated)}
              </p>
            ) : null}
          </div>
          {block.payload.audioCue ? <AudioTrigger cue={block.payload.audioCue} /> : null}
        </div>
      ) : null}

      <div className="sj-phones-grid grid grid-cols-1 sm:grid-cols-2">
        {phones.map((phone, phoneIdx) => {
          const qTr = resolveTranslation(host, translationKey.line(phone.question.lineId), phone.question.text)
          const rTr = phone.reply ? resolveTranslation(host, translationKey.line(phone.reply.lineId), phone.reply.text) : undefined
          return (
            <div key={phone.key} data-sj-phone-unit={phoneIdx + 1} className="sj-phone-unit relative">
              <div aria-hidden="true" className="sj-phone-handset">
                <SejongPhoneHandsetSvg />
                <div className="sj-phone-screen">
                  <div className="sj-phone-status-bar">
                    <SejongPhoneStatusIconsSvg />
                  </div>
                  <div className="sj-phone-search-bar flex items-center justify-end">
                    <span className="sj-phone-search-icon">
                      <SejongPhoneSearchIconSvg />
                    </span>
                  </div>
                  <div className="sj-phone-canvas" />
                </div>
              </div>

              <div data-sj-phone-turn="question" className="sj-phone-turn sj-phone-turn-q">
                <div className="sj-phone-bubble sj-phone-bubble-q relative flex items-center">
                  <SejongPhoneBubbleSvg kind="q" />
                  <span
                    aria-hidden="true"
                    data-sj-phone-avatar={phoneIdx % 2 === 0 ? 'left' : 'right'}
                    className={`sj-phone-avatar-ring sj-phone-avatar-ring-${phoneIdx % 2 === 0 ? 'a' : 'b'} relative z-10 shrink-0 overflow-hidden rounded-full`}
                  >
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt=""
                        onError={() => setAvatarFailed(true)}
                        className={`sj-phone-avatar-img sj-phone-avatar-img-${phoneIdx % 2 === 0 ? 'left' : 'right'}`}
                      />
                    ) : null}
                  </span>
                  <div className="relative z-10 min-w-0 flex-1">
                    <p className="sj-phone-text text-pretty">
                      <PrintedRun explanationLang={host.explanationLanguages?.get(translationKey.line(phone.question.lineId))}>
                        {renderInlineEmphasis(phone.question.text)}
                      </PrintedRun>
                    </p>
                    {phone.question.audioCue ? <AudioTrigger cue={phone.question.audioCue} /> : null}
                  </div>
                </div>
              </div>

              {phone.reply ? (
                <div data-sj-phone-turn="reply" className="sj-phone-turn sj-phone-turn-a">
                  <div className="sj-phone-bubble sj-phone-bubble-a relative flex items-center">
                    <SejongPhoneBubbleSvg kind="a" />
                    <span className="sj-phone-mic-ring relative z-10 shrink-0 overflow-hidden rounded-full">
                      <SejongPhoneMicSvg />
                    </span>
                    <div className="relative z-10 min-w-0 flex-1">
                      <p className="sj-phone-text text-pretty">
                        <PrintedRun explanationLang={host.explanationLanguages?.get(translationKey.line(phone.reply.lineId))}>
                          {renderInlineEmphasis(phone.reply.text)}
                        </PrintedRun>
                      </p>
                      {phone.reply.audioCue ? <AudioTrigger cue={phone.reply.audioCue} /> : null}
                    </div>
                  </div>
                </div>
              ) : null}

              {qTr || rTr ? (
                <div className="sj-phone-gloss-list relative z-10 flex flex-col">
                  {qTr ? <p lang={host.translationLang} className="sj-gloss sj-phone-gloss">{renderInlineEmphasis(qTr)}</p> : null}
                  {rTr ? <p lang={host.translationLang} className="sj-gloss sj-phone-gloss">{renderInlineEmphasis(rTr)}</p> : null}
                </div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
